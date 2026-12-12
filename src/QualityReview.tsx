import type {Doc} from "./model";
import type {QualityFinding,QualityReview as Review} from "./quality-findings";
import {Modal} from "./ui";

export function QualityReview({review,doc,close,jump}:{review:Review;doc:Doc;close:()=>void;jump:(f:QualityFinding)=>void}){
  return <Modal title="Unterrichtsbereitschaft" close={close} wide>
    {review.status==="checking"?<div role="status"><p>Material und Lesbarkeit werden geprüft …</p><progress/><footer><button onClick={close}>Abbrechen</button></footer></div>
      :review.status==="error"?<><p role="alert">{review.message}</p><p>Die Prüfung ist nicht vollständig. Die Präsentation wurde nicht verändert.</p></>
      :<>
        <p>Die Prüfung verändert deine Präsentation nicht. Hinweise zur Projektion sind Orientierungswerte, keine automatische Qualitätsbewertung.</p>
        <div className="quality-findings">
          {(["problem","hint"] as const).map(severity=>{
            const entries=review.findings.filter(f=>f.severity===severity);
            return <section key={severity}>
              <h3>{severity==="problem"?"Material und Lesbarkeit":"Projektionshinweise"}</h3>
              {!entries.length?<p>{severity==="problem"?"Keine Ressourcen- oder Textüberlaufprobleme gefunden.":"Keine zusätzlichen Hinweise gefunden."}</p>:<ul>
                {entries.map((finding,i)=>{
                  const index=doc.slides.findIndex(s=>s.id===finding.slideId);
                  return <li key={i} data-quality-finding={severity}>
                    <span>{finding.message}</span>
                    {index>=0&&<button type="button" onClick={()=>jump(finding)} aria-label={"Zur Folie "+(index+1)+(finding.itemId?" und Element":"")}>Zur Folie {index+1}</button>}
                  </li>;
                })}
              </ul>}
            </section>;
          })}
        </div>
        <p>Aufgabenverständnis, sichtbare Lösungen und Lesbarkeit aus der letzten Sitzreihe vor Ort prüfen.</p>
      </>}
  </Modal>;
}
