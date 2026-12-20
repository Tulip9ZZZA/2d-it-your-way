// FRAME-EXACT MP4 ENCODE — PNG frames piped to ffmpeg (libx264, yuv420p,
// faststart). Art animates on twos inside a full-rate container: each art
// frame is repeated `step` times so the MP4 timestamps match wall time.
import { spawn } from "node:child_process";

export interface EncodeJob {
  width: number;
  height: number;
  fps: number;
  /** repeated-frame stream: png buffers already expanded to container frames */
  frames: Buffer[];
  out: string;
}

export const encodeMp4 = (job: EncodeJob): Promise<void> =>
  new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-vcodec",
      "png",
      "-framerate",
      String(job.fps),
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "17",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      job.out,
    ]);
    ff.on("error", reject);
    let stderr = "";
    ff.stderr.on("data", (d) => (stderr += d.toString()));
    ff.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-400)}`));
    });
    for (const f of job.frames) {
      ff.stdin.write(f);
    }
    ff.stdin.end();
  });
