"""Build and verify a signed APK from the community edition. No Gradle or online dependencies."""
from pathlib import Path
import argparse
import ctypes
import hashlib
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile, ZIP_STORED

ROOT = Path(__file__).resolve().parent
ANDROID = ROOT / "android"
DIST = ROOT / "dist"
PAGE = DIST / "RosterLab-v0.2.8.html"
PACKAGE = "cn.rosterlab.community"
SUFFIX = ".exe" if os.name == "nt" else ""


def dpapi(data, protect):
    """Bind the generated PKCS#12 password to the current Windows user."""
    class Blob(ctypes.Structure):
        _fields_ = [("cbData", ctypes.c_uint32), ("pbData", ctypes.c_void_p)]
    buf = ctypes.create_string_buffer(data)
    source = Blob(len(data), ctypes.cast(buf, ctypes.c_void_p))
    output = Blob()
    api = ctypes.windll.crypt32
    fn = api.CryptProtectData if protect else api.CryptUnprotectData
    if not fn(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(output)):
        raise ctypes.WinError()
    try:
        return ctypes.string_at(output.pbData, output.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(output.pbData))


def signing(keytool, initialize):
    if os.environ.get("ROSTERLAB_KEYSTORE"):
        ks = Path(os.environ["ROSTERLAB_KEYSTORE"]).expanduser().resolve(strict=True)
        if not os.environ.get("ROSTERLAB_PASSWORD"):
            raise RuntimeError("指定签名库后还需提供 ROSTERLAB_PASSWORD")
        return ks, os.environ["ROSTERLAB_PASSWORD"]
    if os.name != "nt":
        raise RuntimeError("请用 ROSTERLAB_KEYSTORE 和 ROSTERLAB_PASSWORD 提供签名库")
    base = Path.home() / ".rosterlab" / "signing"
    ks = base / "release.p12"
    sealed = base / "release.dpapi"
    if ks.exists() != sealed.exists():
        raise RuntimeError("签名文件不完整，请从原始备份恢复，不会覆盖现存文件。")
    if ks.exists():
        return ks, dpapi(sealed.read_bytes(), False).decode("ascii")
    if not initialize:
        raise RuntimeError("未找到原签名。恢复原签名后再打包，只有首次发行才使用 --init-signing。")
    base.mkdir(exist_ok=True, parents=True)
    password = secrets.token_urlsafe(36)
    encrypted = dpapi(password.encode("ascii"), True)
    if dpapi(encrypted, False) != password.encode("ascii"):
        raise RuntimeError("无法安全保存签名密码")
    with tempfile.TemporaryDirectory(prefix="key-", dir=base) as temp:
        temp_key = Path(temp) / ks.name
        subprocess.run([keytool, "-genkeypair", "-alias", "rosterlab", "-storetype", "PKCS12",
                        "-keystore", temp_key, "-storepass:env", "ROSTERLAB_PASSWORD",
                        "-keypass:env", "ROSTERLAB_PASSWORD", "-keyalg", "RSA", "-keysize", "3072",
                        "-validity", "10000", "-dname", "CN=Roster Lab, O=Roster Lab, C=CN"],
                       env={**os.environ, "ROSTERLAB_PASSWORD": password}, check=True)
        with sealed.open("xb") as fd:
            fd.write(encrypted)
        temp_key.rename(ks)
    return ks, password


def verify_asset(apk, expected):
    with ZipFile(apk) as archive:
        names = archive.namelist()
        if archive.testzip() is not None or len(set(names)) != len(names):
            raise ValueError("APK 结构无效")
        if [n for n in names if n.startswith("assets/")] != ["assets/index.html"]:
            raise ValueError("APK 夹带其他数据")
        if archive.read("assets/index.html") != expected or "classes.dex" not in names:
            raise ValueError("网页快照或程序不完整")
        if any(n.startswith("lib/") or n.endswith((".p12", ".jks", ".dpapi")) for n in names):
            raise ValueError("存在非预期的私有文件或原生库")


def selected_page():
    raw = PAGE.read_bytes()
    seed = json.loads(re.search(rb'id="seed">(.+?)</script>', raw, re.S)[1])
    if seed != {"samples": []}:
        raise ValueError("Build must not contain user rosters")
    return raw


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--output", type=Path)
    p.add_argument("--init-signing", action="store_true", help="create a private local key on the first release only")
    p.add_argument("--version-code", type=int)
    p.add_argument("--version-name")
    args = p.parse_args()
    sdk = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or ROOT / "work/android/sdk")
    jhome = Path(os.environ.get("JAVA_HOME") or ROOT / "work/android/jdk")
    build = sdk / "build-tools/36.0.0"
    jar = sdk / "platforms/android-36/android.jar"
    aapt = build / ("aapt2" + SUFFIX)
    align = build / ("zipalign" + SUFFIX)
    java, javac, keytool = [jhome / "bin" / (name + SUFFIX) for name in ("java", "javac", "keytool")]
    signer = [java, "-jar", build / "lib/apksigner.jar"]
    for tool in [jar, aapt, align, java, javac, keytool, signer[-1], build / "lib/d8.jar"]:
        if not tool.is_file():
            raise FileNotFoundError(tool)
    xml = (ANDROID / "AndroidManifest.xml").read_text(encoding="utf8")
    version = args.version_name or re.search(r'android:versionName="([^"]+)"', xml)[1]
    code = args.version_code if args.version_code is not None else int(re.search(r'android:versionCode="(\d+)"', xml)[1])
    if not re.fullmatch(r"[0-9]+(?:\.[0-9]+){2}(?:-[A-Za-z0-9.]+)?", version) or not 0 < code <= 2_100_000_000:
        raise ValueError("版本无效")
    xml = re.sub('android:versionName="[^"]+"', f'android:versionName="{version}"', xml)
    xml = re.sub('android:versionCode="[^"]+"', f'android:versionCode="{code}"', xml)
    output = (args.output or DIST / "RosterLab-v0.2.8.apk").resolve()
    if output.suffix.lower() != ".apk":
        raise ValueError("请指定 .apk 文件")
    subprocess.run([sys.executable, "build.py"], cwd=ROOT, check=True)
    page = selected_page()
    with tempfile.TemporaryDirectory(prefix="roster-apk-") as tmp:
        folder = Path(tmp)
        def run(*command, env=None):
            subprocess.run(command, cwd=folder, check=True, env=env)
        for sub in ["classes", "dex", "assets"]:
            (folder / sub).mkdir()
        (folder / "AndroidManifest.xml").write_text(xml, encoding="utf-8")
        (folder / "assets/index.html").write_bytes(page)
        sources = folder / "src" / "cn" / "rosterlab" / "community"
        sources.mkdir(parents=True)
        for name in ["MainActivity.java", "Documents.java", "Downloads.java"]:
            shutil.copyfile(ANDROID / name, sources / name)
        for target, source in [
            ("values/app.xml", "app.xml"),
            ("drawable/crest.xml", "crest.xml"),
            ("mipmap-anydpi-v26/ic_launcher.xml", "launcher26.xml"),
            ("mipmap-anydpi-v33/ic_launcher.xml", "launcher33.xml"),
        ]:
            path = folder / "res" / target
            path.parent.mkdir(parents=True)
            shutil.copyfile(ANDROID / source, path)
        run(aapt, "compile", "--dir", "res", "-o", "res.zip")
        run(aapt, "link", "-o", "raw.apk", "-I", jar, "--manifest", "AndroidManifest.xml", "-A", "assets", "res.zip")
        run(javac, "-encoding", "UTF-8", "--release", "8", "-classpath", jar, "-d", "classes",
            *sorted((folder / "src").rglob("*.java")))
        run(java, "-cp", build / "lib/d8.jar", "com.android.tools.r8.D8", "--release", "--min-api", "26",
            "--lib", jar, "--output", "dex", *sorted((folder / "classes").rglob("*.class")))
        with ZipFile(folder / "raw.apk", "a", ZIP_STORED) as z:
            z.write(folder / "dex/classes.dex", "classes.dex")
        run(align, "-f", "4", "raw.apk", "aligned.apk")
        ks, password = signing(keytool, args.init_signing)
        run(*signer, "sign", "--ks", ks, "--ks-key-alias", os.getenv("ROSTERLAB_ALIAS", "rosterlab"),
            "--ks-pass", "env:ROSTERLAB_PASSWORD", "--v4-signing-enabled", "false", "--out", "release.apk",
            "aligned.apk", env={**os.environ, "ROSTERLAB_PASSWORD": password})
        run(*signer, "verify", "--verbose", "--print-certs", "release.apk")
        run(align, "-c", "4", "release.apk")
        info = subprocess.check_output([aapt, "dump", "badging", "release.apk"], cwd=folder).decode("utf-8")
        if not all(v in info for v in [f"package: name='{PACKAGE}'", f"versionCode='{code}'",
                f"versionName='{version}'", "minSdkVersion:'26'", "targetSdkVersion:'36'",
                "launchable-activity: name='cn.rosterlab.community.MainActivity'"]) or \
                re.findall(r"uses-permission[^:]*: name='([^']+)'",info) != ["android.permission.INTERNET"] or "application-debuggable" in info:
            raise ValueError(info)
        signed = folder / "release.apk"
        verify_asset(signed, page)
        output.parent.mkdir(exist_ok=True, parents=True)
        with tempfile.NamedTemporaryFile(dir=output.parent, suffix=".tmp", delete=False) as temp_apk:
            temp_apk.write(signed.read_bytes())
        Path(temp_apk.name).replace(output)
        digest = hashlib.sha256(output.read_bytes()).hexdigest()
        output.with_suffix(".apk.sha256").write_text(f"{digest}  {output.name}\n", encoding="utf-8", newline="\n")
        print("PASS", PACKAGE, version, code, "· Android 8+ · INTERNET only ·", output.stat().st_size, "bytes")
        print(digest, output)


if __name__ == "__main__":
    main()
