// A short question-specific note is separate from the numbered textbook cards.
export function QuestionConcept({ concept, language }) {
  if (!concept) return null;
  const [title, body] = concept;
  return (
    <details className="related-panel question-concept">
      <summary>{language === 'eng' ? 'Key concept' : '解题知识点'} · {title}</summary>
      <p>{body}</p>
    </details>
  );
}
