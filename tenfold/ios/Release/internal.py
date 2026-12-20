"""Sign in an ephemeral hosted Mac; never put signing material in the checkout."""
import base64
import datetime
import hashlib
import os
from pathlib import Path
import plistlib
import re
import secrets
import shlex
import subprocess
import sys
import tempfile
import uuid

from check import read, require, verify

BUNDLE = "app.tenfold.personal"
RELEASE = Path(__file__).resolve().parent


def export_failure(output):
    # CI logs are public. Only emit fixed labels, never a line of Xcode output.
    markers = {
        "profile missing": ("no profiles for", "requires a provisioning profile", "no provisioning profile"),
        "profile mismatch": ("doesn't include", "doesn't support", "doesn't match", "does not include"),
        "signing identity": ("no signing certificate", "private key", "distribution certificate"),
        "account": ("no accounts", "no account for", "not logged in", "session has expired"),
        "entitlements": ("entitlement", "push notifications"),
        "internal testing": ("testflightinternaltestingonly", "internal testing only"),
        "export options": ("exportoptionsplist", "exportoptions.plist", "export options", "expected one of"),
        "team": ("no team", "select a development team", "requires a development team"),
        "archive": ("not a single-bundle", "not an ios app archive", "malformed archive"),
        "signing tool": ("codesign failed", "errsecinternalcomponent", "code signing failed"),
        "permissions": ("permission denied", "operation not permitted"),
        "network": ("network connection", "internet connection", "timed out"),
    }
    data = output.lower()
    return ", ".join(label for label, keys in markers.items()
                     if any(k.encode() in data for k in keys)) or "other export error"


def run(*args, cwd=None):
    # Keep security arguments and tool output (which can contain identities) out of public logs.
    result = subprocess.run(args, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode and args[:2] == ("xcodebuild", "-exportArchive"):
        require(False, "IPA export: " + export_failure(result.stdout + result.stderr))
    require(result.returncode == 0, f"{args[0]} failed during the indicated phase")
    return result.stdout


def profile_info(profile, now):
    team, = profile["TeamIdentifier"]
    require(re.fullmatch(r"[A-Z0-9]{10}", team), "invalid team")
    require(profile.get("Name") == "Tenfold App Store 10718", "profile name")
    require(profile["CreationDate"] <= now < profile["ExpirationDate"], "profile validity")
    require("iOS" in profile["Platform"] and "ProvisionedDevices" not in profile
            and not profile.get("ProvisionsAllDevices"), "expected iOS App Store profile")
    verify_entitlements(profile["Entitlements"], team)
    cert, = profile["DeveloperCertificates"]
    # Xcode and security use the SHA-1 fingerprint as an identity selector.
    return team, str(uuid.UUID(profile["UUID"])).upper(), hashlib.sha1(cert).hexdigest().upper()


def verify_entitlements(ent, team):
    for key, value in {
        "application-identifier": team + "." + BUNDLE,
        "com.apple.developer.team-identifier": team,
        "aps-environment": "production",
        "get-task-allow": False,
        "beta-reports-active": True,
    }.items():
        require(ent.get(key) == value, "invalid entitlement: " + key)


def export_options(team, profile_id, fingerprint):
    options = read(RELEASE / "Internal.plist")
    require(options["testFlightInternalTestingOnly"] is True
            and options["manageAppVersionAndBuildNumber"] is False
            and options["method"] == "app-store-connect"
            and options["destination"] == "export", "internal export policy")
    return dict(options, signingStyle="manual", teamID=team, signingCertificate=fingerprint,
                provisioningProfiles={BUNDLE: profile_id})


def check_signature(app, build, team, profile, fingerprint, work):
    verify(app, build)
    run("codesign", "--verify", "--deep", "--strict", app)
    # The default display format for DER entitlements is human-readable, not a plist.
    ent = plistlib.loads(run("codesign", "-d", "--entitlements", "-", "--xml", app))
    verify_entitlements(ent, team)
    embedded = app / "embedded.mobileprovision"
    require(embedded.read_bytes() == profile.read_bytes(), "embedded profile mismatch")
    run("codesign", "-d", "--extract-certificates", app, cwd=work)
    require(hashlib.sha1((work / "codesign0").read_bytes()).hexdigest().upper() == fingerprint,
            "unexpected signing certificate")


def build_ipa(work, build, destination):
    print("Checking the distribution profile and signing identity", flush=True)
    profile = work / "input.mobileprovision"
    profile.write_bytes(base64.b64decode(os.environ.pop("TENFOLD_PROFILE_B64"), validate=True))
    p12 = work / "distribution.p12"
    p12.write_bytes(base64.b64decode(os.environ.pop("TENFOLD_P12_B64"), validate=True))
    password = os.environ.pop("TENFOLD_P12_PASSWORD")
    decoded = plistlib.loads(run("security", "cms", "-D", "-i", profile))
    now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    team, profile_id, fingerprint = profile_info(decoded, now)
    store = Path.home() / "Library/Developer/Xcode/UserData/Provisioning Profiles"
    store.mkdir(parents=True, exist_ok=True)
    installed = store / (profile_id + ".mobileprovision")
    keychain = work / "temp.keychain-db"
    prior = shlex.split(run("security", "list-keychains", "-d", "user").decode())
    require(prior, "missing original keychain list")
    key = secrets.token_hex(32)
    run("security", "create-keychain", "-p", key, keychain)
    added = False
    try:
        run("security", "set-keychain-settings", "-lut", "3600", keychain)
        run("security", "unlock-keychain", "-p", key, keychain)
        run("security", "import", p12, "-P", password, "-T", "/usr/bin/codesign",
            "-T", "/usr/bin/security", "-k", keychain)
        p12.unlink()
        run("security", "set-key-partition-list", "-S", "apple-tool:,apple:,codesign:",
            "-s", "-k", key, keychain)
        run("security", "list-keychains", "-d", "user", "-s", keychain, *prior)
        require(fingerprint in run("security", "find-identity", "-v", "-p", "codesigning",
                                   keychain).decode(), "no valid identity matching this profile")
        with installed.open("xb") as stream:
            added = True
            stream.write(profile.read_bytes())
        ent = read(Path("Tenfold/Tenfold.entitlements"))
        ent["aps-environment"] = "production"
        ent_path = work / "production.entitlements"
        ent_path.write_bytes(plistlib.dumps(ent))
        options = work / "options.plist"
        # Use the same verified profile name and distribution selector as archive.
        # The exported certificate and embedded profile must still match byte for byte.
        options.write_bytes(plistlib.dumps(export_options(team, decoded["Name"], "Apple Distribution")))
        archive = work / "Tenfold.xcarchive"
        print("Archiving the signed release", flush=True)
        run("xcodebuild", "-quiet", "-project", "Tenfold.xcodeproj", "-scheme", "Tenfold",
            "-configuration", "Release", "-destination", "generic/platform=iOS",
            "-archivePath", archive, "-derivedDataPath", work / "DerivedData",
            "CURRENT_PROJECT_VERSION=" + build, "DEVELOPMENT_TEAM=" + team,
            "CODE_SIGN_STYLE=Manual", "CODE_SIGN_IDENTITY=Apple Distribution",
            "PROVISIONING_PROFILE_SPECIFIER=" + decoded["Name"],
            "CODE_SIGN_ENTITLEMENTS=" + str(ent_path), "archive")
        verify(archive / "Products/Applications/Tenfold.app", build)
        print("Exporting internal-only IPA", flush=True)
        run("xcodebuild", "-exportArchive", "-archivePath", archive,
            "-exportOptionsPlist", options, "-exportPath", work / "export")
        ipa, = (work / "export").glob("*.ipa")
        print("Verifying the exported payload", flush=True)
        run("ditto", "-x", "-k", ipa, work / "expanded")
        app, = (work / "expanded/Payload").glob("*.app")
        check_signature(app, build, team, profile, fingerprint, work)
        ipa.rename(destination)
    finally:
        if added:
            installed.unlink(missing_ok=True)
        try:
            run("security", "list-keychains", "-d", "user", "-s", *prior)
        finally:
            run("security", "delete-keychain", keychain)


def main(build):
    require(sys.platform == "darwin" and os.getenv("RUNNER_ENVIRONMENT") == "github-hosted",
            "use a GitHub-hosted Mac")
    require(re.fullmatch(r"[1-9][0-9]{0,3}", build), "build number")
    require(all(os.getenv(k) for k in ("TENFOLD_PROFILE_B64", "TENFOLD_P12_B64",
                                        "TENFOLD_P12_PASSWORD")), "signing inputs missing")
    os.umask(0o077)
    temp = Path(os.environ["RUNNER_TEMP"])
    target = temp / "Tenfold.ipa"
    require(not target.exists(), "stale IPA")
    with tempfile.TemporaryDirectory(dir=temp) as scratch:
        build_ipa(Path(scratch), build, target)
    print("Verified signed internal build " + build)


if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except Exception as exc:
        sys.exit("Signing stopped: " + type(exc).__name__)
