/** The commit this page was built from, to check which version a device is running. */
export function BuildId() {
  return <p dir="ltr" data-testid="text-build-id" className="text-center text-[10px] text-muted-foreground/60">build {import.meta.env.VITE_BUILD_SHA || "dev"}</p>;
}
