/** Optional MP4 conversion hook. The core app never downloads a wasm runtime automatically. */
export interface Mp4Transcoder {
  transcode(input: Blob, options?: { filename?: string; onProgress?: (progress: number) => void }): Promise<Blob>
}

export interface FfmpegRunner {
  writeFile: (path: string, data: Uint8Array) => Promise<void>
  exec: (...args: string[]) => Promise<number>
  readFile: (path: string) => Promise<Uint8Array>
  deleteFile?: (path: string) => Promise<void>
}

/** Adapt a loaded @ffmpeg/ffmpeg instance without making it a hard dependency. */
export function createFfmpegTranscoder(ffmpeg: FfmpegRunner): Mp4Transcoder {
  return {
    async transcode(input, options) {
      const inputPath = 'jianying-input.webm'
      const outputPath = 'jianying-output.mp4'
      await ffmpeg.writeFile(inputPath, new Uint8Array(await input.arrayBuffer()))
      await ffmpeg.exec('-i', inputPath, '-c:v', 'libx264', '-preset', 'fast', '-movflags', 'faststart', '-c:a', 'aac', outputPath)
      options?.onProgress?.(90)
      const output = await ffmpeg.readFile(outputPath)
      await ffmpeg.deleteFile?.(inputPath)
      await ffmpeg.deleteFile?.(outputPath)
      const bytes = Uint8Array.from(output)
      return new Blob([bytes.buffer as ArrayBuffer], { type: 'video/mp4' })
    },
  }
}

export function canUseMp4Transcoder(transcoder?: Mp4Transcoder | null): boolean {
  return Boolean(transcoder?.transcode)
}
