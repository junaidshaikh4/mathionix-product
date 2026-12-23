import { ButtonLink } from "@/components/ButtonLink";

export default function NotFound() {
  return (
    <section className="container page-head">
      <h1>Page not found</h1>
      <p className="lead">The page you requested does not exist.</p>
      <ButtonLink href="/">Back to home</ButtonLink>
    </section>
  );
}
