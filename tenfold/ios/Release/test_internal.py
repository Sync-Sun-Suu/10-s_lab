"""Offline release checks. No developer credentials, keychain or network."""
import datetime
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import plistlib

import internal


class Policy(unittest.TestCase):
    def setUp(self):
        self.now = datetime.datetime(2026, 1, 2)
        self.team = "T123456789"
        self.profile = dict(
            Name="Tenfold App Store 10718", Platform=["iOS"], TeamIdentifier=[self.team],
            UUID="01234567-89AB-CDEF-0123-456789ABCDEF",
            CreationDate=self.now - datetime.timedelta(days=1),
            ExpirationDate=self.now + datetime.timedelta(days=1),
            DeveloperCertificates=[b"fixture"],
            Entitlements={"application-identifier": self.team + ".app.tenfold.personal",
                          "com.apple.developer.team-identifier": self.team,
                          "aps-environment": "production", "get-task-allow": False,
                          "beta-reports-active": True})

    def test_internal_only(self):
        team, uid, fingerprint = internal.profile_info(self.profile, self.now)
        options = internal.export_options(team, uid, fingerprint)
        self.assertEqual(options["signingStyle"], "manual")
        self.assertEqual(options["provisioningProfiles"], {internal.BUNDLE: uid})
        self.assertIs(options["testFlightInternalTestingOnly"], True)
        self.assertEqual(options["destination"], "export")

    def test_profile_constraints(self):
        for change in [dict(ExpirationDate=self.now), dict(ProvisionedDevices=[]),
                       dict(ProvisionsAllDevices=True), dict(TeamIdentifier=["ZZZZZZZZZZ"]),
                       dict(Platform=["macOS"]), dict(Name="Different")]:
            with self.subTest(change=change), self.assertRaises(SystemExit):
                internal.profile_info(dict(self.profile, **change), self.now)

    def test_entitlements(self):
        for key, value in {"application-identifier": self.team + ".other",
                           "com.apple.developer.team-identifier": "other",
                           "aps-environment": "development", "get-task-allow": True,
                           "beta-reports-active": False}.items():
            ent = {**self.profile["Entitlements"], key: value}
            with self.subTest(key=key), self.assertRaises(SystemExit):
                internal.verify_entitlements(ent, self.team)

    def test_certificate_mismatch(self):
        info = internal.profile_info(self.profile, self.now)
        with tempfile.TemporaryDirectory() as directory, patch.object(internal, "verify"), \
                patch.object(internal, "run", return_value=plistlib.dumps(self.profile["Entitlements"])):
            work = Path(directory)
            profile = work / "embedded.mobileprovision"
            profile.write_bytes(b"fixture profile")
            (work / "codesign0").write_bytes(b"different")
            with self.assertRaisesRegex(SystemExit, "certificate"):
                internal.check_signature(work, "1", self.team, profile, info[2], work)
            (work / "codesign0").write_bytes(b"fixture")
            internal.check_signature(work, "1", self.team, profile, info[2], work)


if __name__ == "__main__":
    unittest.main()
