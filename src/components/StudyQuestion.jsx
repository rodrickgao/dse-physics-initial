import { readerStage } from '../lib/reader-return';
import { StudyContent } from './StudyContent';
import { useMembership, MemberNotice } from './Membership';
import { track } from '../lib/activity';
import { useEffect, useRef, useState } from "react";
import { useContentMotion } from '../lib/use-content-motion';
import { loadStudyQuestion, officialAnswerPresentation, originalMarkingHtml, STUDY_CSS } from "../lib/study-content";
import { Button } from "./ui/button";

export function StudyQuestion({ year, language, questionKey, question, ScanImages }) {
  const membership = useMembership();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [stage, setStage] = useState(1);
  const [sourceOpen, setSourceOpen] = useState(false);
  const en = language === "eng";
  const contentRef = useRef(null);
  useContentMotion(contentRef, `${language}:${questionKey}`, '', { initial: true, ready: !loading });
  useEffect(() => {
    setStage(readerStage(questionKey));
  }, [questionKey]);
  useEffect(() => {
    let cancelled = false;setRecord(null);setLoading(true);setError(false);
    loadStudyQuestion(questionKey, language).then((data) => {if (!cancelled) setRecord(data);}).catch(() => {if (!cancelled) setError(true);}).finally(() => {if (!cancelled) setLoading(false);});
    return () => {cancelled = true;};
  }, [year.year, language, questionKey, revision, membership.revision]);
  const rich = (value,type) => <StudyContent html={value} type={type} language={language} structuredQuestion={type === 'question' && record.kind === 'structured'}/>;
  const official = !loading && !error && stage >= 2 ? officialAnswerPresentation(record, question, year.id) : null;
  const source = official?.type === 'marking' ? originalMarkingHtml(record) : '';
  return <div ref={contentRef} className="study-flow" data-question={questionKey} data-focus-target={!loading ? `question:${questionKey}` : undefined} aria-busy={loading}>
    <style>{STUDY_CSS}</style>

    <section className="study-stage"><h3><span>1</span>{"题目"}</h3>
      {loading ? <p role="status">{"正在加载文字版…"}</p> : record?.question ? rich(record.question, "question") : <><p className="study-source-note">{"原题扫描"}</p><ScanImages yearId={year.id} paths={question.question} label={question.label}/></>}
      {error && <p role="alert">{"未能加载文字版。"}<Button variant="outline" onClick={() => setRevision(revision + 1)}>{"重新加载"}</Button></p>}
    </section>
    <Button data-tour="paper-solution" className="stage-toggle" disabled={loading || error} aria-expanded={stage >= 2} aria-controls="official-stage" onClick={() => { if (stage < 2) track('answer_view', questionKey); setStage(stage >= 2 ? 1 : 2); }}>{stage >= 2 ? ("收起解答") : ("查看解答")}</Button>
    {stage >= 2 && <section className="study-stage" id="official-stage"><h3><span>2</span>{"标答／评分参考"}</h3>
      
      {official && rich(official.html, official.type)}
      {source && <div className="study-marking-source">
        <Button type="button" size="sm" variant="outline" aria-expanded={sourceOpen} aria-controls="original-marking-scan" onClick={() => setSourceOpen(open => !open)}>
          {sourceOpen ? (en ? 'Hide original marking scan' : '收起原評分截圖') : (en ? 'View original marking scan' : '查看原評分截圖')}
        </Button>
        {sourceOpen && <div id="original-marking-scan">{rich(source, 'official')}</div>}
      </div>}
      {!membership.active && <MemberNotice>会员专享 · 详解</MemberNotice>}<Button disabled={loading || error || !membership.active} className="stage-toggle" aria-expanded={stage >= 3} aria-controls="reasoning-stage" onClick={() => { if (stage < 3) track('reasoning_view', questionKey); setStage(stage >= 3 ? 2 : 3); }}>{stage >= 3 ? ("收起详解") : ("查看详解")}</Button>
    </section>}
    {membership.active && stage >= 3 && <section className="study-stage" id="reasoning-stage"><h3><span>3</span>{"详解"}</h3>{!loading && !error && (record?.reasoning ? rich(record.reasoning, "reasoning") : <p className="study-source-note">{"详细思路尚待核验。"}</p>)}</section>}
  </div>;
}
