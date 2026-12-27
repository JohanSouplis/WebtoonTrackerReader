import {
  isVerifyingThisCode,
  recordJourney,
} from "../../scripts/verification.mjs";

export default class VerifiedReporter {
  onBegin() {
    this.isRecording = !process.env.EXTENSION_BUILD && isVerifyingThisCode();
  }

  onTestEnd({ id }, { status }) {
    if (this.isRecording) {
      recordJourney(id, status === "passed");
    }
  }

  printsToStdio() {
    return false;
  }
}
