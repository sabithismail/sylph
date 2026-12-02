import Link from "next/link";

/** After a failed AI attempt, point to the no-AI editor. */
export default function OwnWordsHint({ error }: { error: string }) {
  if (!/busy|resting|limit|today|connect|wrong|again/i.test(error)) return null;
  return (
    <>
      {" "}
      <Link href="/write" className="underline underline-offset-4">Or write it in your own words.</Link>
    </>
  );
}
