"""Check the archived product, not just XcodeGen inputs. No credentials needed."""
import plistlib
import sys
from pathlib import Path


def read(path):
    with path.open("rb") as stream:
        return plistlib.load(stream)


def require(condition, message):
    if not condition:
        raise SystemExit("Tenfold release check: " + message)


def verify(app, build):
    info = read(app / "Info.plist")
    for key, value in {
        "CFBundleIdentifier": "app.tenfold.personal",
        "CFBundleShortVersionString": "1.0",
        "CFBundleVersion": build,
        "CFBundleSupportedPlatforms": ["iPhoneOS"],
    }.items():
        require(info.get(key) == value, key)
    require(set(info["UIDeviceFamily"]) == {1, 2}, "device families")
    require(int(info["DTXcode"]) >= 2600, "Xcode 26+")
    require(int(info["DTSDKName"].removeprefix("iphoneos").split(".")[0]) >= 26, "iOS SDK 26+")
    require(len(set(info.get("UISupportedInterfaceOrientations~ipad", []))) == 4, "iPad orientations")
    require({"bluetooth-central", "remote-notification"} <= set(info["UIBackgroundModes"]), "background modes")
    require(info.get("NSBluetoothAlwaysUsageDescription"), "Bluetooth usage")
    require(info.get("CFBundleIcons", {}).get("CFBundlePrimaryIcon"), "app icon")
    require("TenfoldInk-Regular.ttf" in info["UIAppFonts"], "Tenfold Ink registration")
    for name in info["UIAppFonts"] + ["Assets.car", "Native-Font-Licenses.txt", info["CFBundleExecutable"]]:
        require((app / name).stat().st_size > 0, name)
    privacy = read(app / "PrivacyInfo.xcprivacy")
    require(any(api["NSPrivacyAccessedAPIType"] == "NSPrivacyAccessedAPICategoryUserDefaults"
                and "CA92.1" in api["NSPrivacyAccessedAPITypeReasons"]
                for api in privacy["NSPrivacyAccessedAPITypes"]), "UserDefaults reason")
    options = read(Path(__file__).with_name("Internal.plist"))
    require(options.get("testFlightInternalTestingOnly") is True and options.get("destination") == "export"
            and options.get("method") == "app-store-connect"
            and options.get("manageAppVersionAndBuildNumber") is False, "internal-only export options")


if __name__ == "__main__":
    verify(Path(sys.argv[1]), sys.argv[2])
    print("Tenfold: release package checks passed. Signing and delivery are separate.")
