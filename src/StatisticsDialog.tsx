import {useState} from "react";
import {Modal} from "./ui";
import {numberValue} from "./chart";
import {tableStatistics,statisticsRows,changeExplanation,statisticsColumn,statisticsDisplay} from "./statistics";
import type {TableData} from "./table";
export function StatisticsDialog({table,preferred,close,adopt}:{table:TableData;preferred?:(header:boolean)=>number[];close:()=>void;adopt:(rows:string[][],options:{linked:boolean;header:boolean;cols:number[]})=>void}){
  const [header,setHeader]=useState(()=>table.cells[0]?.some(c=>c.text.trim()&&numberValue(c.text)===null)??false);
  const summary=tableStatistics(table,header);
  const [selected,setSelected]=useState<number[]>(()=>preferred?.(header)??summary.filter(s=>s.n>0).slice(0,10).map(s=>s.c));
  const rows=statisticsRows(table,header,selected);
  const [linked,setLinked]=useState(true);
  return <Modal title="Messwerte auswerten" close={close} wide>
    <p>Wähle die Messspalten. Erkannte X- und Kennungsspalten sind nicht vorausgewählt, sofern andere Messspalten verfügbar sind. Leere und ungültige Einträge zählen nicht als Null. „Start → Ende (%)“ vergleicht den letzten mit dem ersten gültigen Wert in Tabellenreihenfolge. Der erste Wert muss positiv sein.</p>
    <label className="toggle"><input type="checkbox" checked={header} onChange={e=>setHeader(e.target.checked)}/> Erste Zeile enthält Überschriften</label>
    <div className="statistics-choices">{summary.map(s=><label key={s.c}>
      <input type="checkbox" checked={selected.includes(s.c)} disabled={!selected.includes(s.c)&&selected.length>=10}
        onChange={e=>setSelected(prev=>e.target.checked?[...prev,s.c]:prev.filter(c=>c!==s.c))}/>
      {s.name} ({s.n} Werte)
    </label>)}</div>
    <div className="statistics-scroll"><table className="statistics-table"><thead><tr>{rows[0].map((x,i)=><th key={i} scope="col">{x}</th>)}</tr></thead>
      <tbody>{rows.slice(1).map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j} title={j===5?changeExplanation(summary.filter(s=>selected.includes(s.c))[i]):undefined}>{statisticsColumn(i+1,j)?statisticsDisplay(v):v}</td>)}</tr>)}</tbody></table></div>
    <small>n = gültige Werte · Leer / ungültig = getrennte Anzahlen · — = kein Wert · n. b. = prozentuale Änderung nicht berechenbar. Zahlen werden nur für die Anzeige gerundet; Diagramme verwenden die gespeicherten Werte.</small>
    {selected.length>0&&<details className="statistics-explanation"><summary>Bezugswerte der prozentualen Änderung</summary>{summary.filter(s=>selected.includes(s.c)).map(s=><p key={s.c}><strong>{s.name}:</strong> {changeExplanation(s)}</p>)}</details>}
    {!selected.length&&<p>Mindestens eine Messreihe auswählen.</p>}
    <label className="toggle"><input type="checkbox" checked={linked} onChange={e=>setLinked(e.target.checked)}/> Mit Rohdaten verknüpfen – bei Änderungen automatisch aktualisieren</label>
    <p>{linked?"Ergebniswerte bleiben bis zum Lösen der Verknüpfung schreibgeschützt.":"Die Auswertung wird als Momentaufnahme übernommen und später nicht automatisch aktualisiert."}</p>
    <footer><button type="button" className="primary" disabled={!selected.length} onClick={()=>adopt(rows,{linked,header,cols:selected})}>Auswertung auf Folie übernehmen</button></footer>
  </Modal>;
}
