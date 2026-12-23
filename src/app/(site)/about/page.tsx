import { CtaBand } from "@/components/CtaBand";
import { Reveal } from "@/components/Reveal";
import { principles } from "@/content/site";
import { getContent } from "@/lib/content";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("About Us", "Mathionix builds practical business software and intelligent applications.", "/about");

export default async function About() {
  const c = await getContent();
  return (
    <>
      <section className="container page-head">
        <p className="eyebrow">About</p>
        <h1>About Mathionix.</h1>
        <p className="lead">{c.about_intro}</p>
      </section>
      <div className="container stack">
        {c.about_mission && <Reveal><div className="detail"><h3>Mission</h3><p>{c.about_mission}</p></div></Reveal>}
        {c.about_vision && <Reveal><div className="detail"><h3>Vision</h3><p>{c.about_vision}</p></div></Reveal>}
        <Reveal>
          <h2>How we build.</h2>
          <ul className="values">{principles.map((p) => <li key={p.title}><h3>{p.title}</h3><p>{p.body}</p></li>)}</ul>
        </Reveal>
      </div>
      <CtaBand />
    </>
  );
}
