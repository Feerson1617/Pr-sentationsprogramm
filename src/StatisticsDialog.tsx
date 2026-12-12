import {useState} from "react";
import {Modal} from "./ui";
import {numberValue} from "./chart";
import {tableStatistics,statisticsRows} from "./statistics";
import type {TableData} from "./table";
export function StatisticsDialog({table,close,adopt}:{table:TableData;close:()=>void;adopt:(rows:string[][],options:{linked:boolean;header:boolean;cols:number[]})=>void}){
  const [header,setHeader]=useState(()=>table.cells[0]?.some(c=>c.text.trim()&&numberValue(c.text)===null)??false);
  const summary=tableStatistics(table,header);
  const [selected,setSelected]=useState<number[]>(()=>summary.filter(s=>s.n>0).slice(0,10).map(s=>s.c));
  const rows=statisticsRows(table,header,selected);
  const [linked,setLinked]=useState(true);
  return <Modal title="Messwerte auswerten" close={close} wide>
    <p>Wähle die Messspalten. Leere und nicht numerische Werte gehen nicht als Null in die Berechnung ein. Prozentuale Änderung: letzter gültiger Wert gegenüber erstem gültigen positiven Wert, in Tabellenreihenfolge. Die Originaldaten bleiben unverändert.</p>
    <label className="toggle"><input type="checkbox" checked={header} onChange={e=>setHeader(e.target.checked)}/> Erste Zeile enthält Überschriften</label>
    <div className="statistics-choices">{summary.map(s=><label key={s.c}>
      <input type="checkbox" checked={selected.includes(s.c)} disabled={!selected.includes(s.c)&&selected.length>=10}
        onChange={e=>setSelected(prev=>e.target.checked?[...prev,s.c]:prev.filter(c=>c!==s.c))}/>
      {s.name} ({s.n} Werte)
    </label>)}</div>
    <div className="statistics-scroll"><table className="statistics-table"><thead><tr>{rows[0].map((x,i)=><th key={i}>{x}</th>)}</tr></thead>
      <tbody>{rows.slice(1).map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
    {!selected.length&&<p>Mindestens eine Messreihe auswählen.</p>}
    <label className="toggle"><input type="checkbox" checked={linked} onChange={e=>setLinked(e.target.checked)}/> Mit Rohdaten verknüpfen – bei Änderungen automatisch aktualisieren</label>
    <p>{linked?"Ergebniswerte bleiben bis zum Lösen der Verknüpfung schreibgeschützt.":"Die Auswertung wird als Momentaufnahme übernommen und später nicht automatisch aktualisiert."}</p>
    <footer><button type="button" className="primary" disabled={!selected.length} onClick={()=>adopt(rows,{linked,header,cols:selected})}>Auswertung auf Folie übernehmen</button></footer>
  </Modal>;
}
