// Runs once per server instance, before any request (Next.js instrumentation
// convention). Node.js runtime only: sharp is a native module.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Restricts libvips to the JPEG/PNG/WebP decoders for the whole process.
    await import("./server/images/guarded-sharp");
  }
}
