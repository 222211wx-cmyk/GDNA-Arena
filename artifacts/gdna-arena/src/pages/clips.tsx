import { useEffect } from "react";

/** Forces the isolated clip boot when reached through the legacy SPA router. */
export default function ClipsPage() {
  useEffect(() => {
    // Replace, so that Back does not land here and bounce forward again.
    window.location.replace(`${import.meta.env.BASE_URL}clips`);
  }, []);
  return <p dir="rtl">جارٍ فتح الكليبز…</p>;
}