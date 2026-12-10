import "server-only";

import { sendEmailVerificationCodeJob } from "@/modules/notifications/services/email-verification";

type VerificationEmailJob = {
  userId: string;
  email: string;
};

const queue: VerificationEmailJob[] = [];
let draining = false;

async function drainQueue() {
  if (draining) return;
  draining = true;
  try {
    while (queue.length > 0) {
      const job = queue.shift();
      if (!job) continue;
      try {
        await sendEmailVerificationCodeJob(job);
      } catch {
        // Do not log job payload (contains email context); log a safe marker only.
        console.error("Email verification job failed");
      }
    }
  } finally {
    draining = false;
  }
}

export function enqueueEmailVerificationCodeJob(job: VerificationEmailJob) {
  queue.push(job);
  queueMicrotask(() => {
    void drainQueue();
  });
}
