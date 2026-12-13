import { CareerChapter } from "@/components/templates/career-chapter";
import { example, sampleEvidence } from "../../sample";

export default function ExampleChapter() {
  return (
    <CareerChapter
      name={example.basics.name}
      experience={example.experience[0]}
      chapters={example.experience}
      backHref="/example"
      evidence={sampleEvidence}
    />
  );
}
