// CloudLinux Passenger loads CommonJS entry points. Dynamically import the
// actual ES module server after Passenger has loaded this wrapper.
import("./src/server.js").catch((error) => {
  console.error("Failed to start ZeeScents API:", error);
  process.exit(1);
});
