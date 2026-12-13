export const keys = ["q", "field", "country", "city", "institution", "based", "period", "kind", "order"];
export const fold = value => String(value || "").toLocaleLowerCase("en").normalize("NFD").replace(/\p{M}/gu, "")
  .replaceAll("ø", "o").replaceAll("ł", "l").replaceAll("ß", "ss").replaceAll("æ", "ae").replaceAll("œ", "oe")
  .replaceAll(/[^\p{L}\p{N}]+/gu, " ").trim();
export const decade = year => 10 * Math.floor(year / 10);
export const token = award => award.facts.split("/").slice(-5, -2).join("-");
export const unique = values => [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,"en"));

export function prepare(rows) {
  const counts = new Map();
  for (const row of rows) counts.set(row.id,(counts.get(row.id)||0)+1);
  return rows.map(r=>({
    ...r, repeat:counts.get(r.id)>1, slug:token(r),
    index:fold([r.name,r.full,r.year,r.motivation,r.field,r.birth?.city,r.birth?.country,
      ...r.affiliations.flatMap(a=>[a.name,a.city,a.country])].join(" ")),
  }));
}
export function filter(rows, f) {
  const words=fold(f.q).split(" ").filter(Boolean);
  const university=fold(f.institution);
  const city=fold(f.city);
  const result=rows.filter(r=>{
    if (f.country && f.country!==r.birth?.country) return false;
    if (city && !fold(r.birth?.city).includes(city)) return false;
    if (f.field && f.field!==r.field) return false;
    if (f.period && +f.period!==decade(r.year)) return false;
    if (f.kind==="repeat" && !r.repeat) return false;
    if (f.kind==="people" && r.organization) return false;
    if (f.kind==="organizations" && !r.organization) return false;
    if (f.kind==="across" && !r.birth?.country) return false;
    // All institution conditions must be true for the same affiliation.
    if ((university || f.based || f.kind==="across") && !r.affiliations.some(a=>
      (!university || fold(a.name).includes(university)) && (!f.based || a.country===f.based)
      && (f.kind!=="across" || (a.country && a.country!==r.birth.country)))) return false;
    return words.every(word=>r.index.includes(word));
  });
  if (f.order==="earliest") result.sort((a,b)=>a.year-b.year);
  if (f.order==="name") result.sort((a,b)=>a.name.localeCompare(b.name,"en"));
  return result;
}
export function timeline(rows, first, last) {
  const counts=new Map();
  for (const r of rows) counts.set(decade(r.year),(counts.get(decade(r.year))||0)+1);
  const bars=[];
  for (let year=decade(first);year<=last;year+=10) bars.push({year,count:counts.get(year)||0});
  return bars;
}
export function stats(rows) {
  return {entries:rows.length, recipients:new Set(rows.map(r=>r.id)).size,
    prizes:new Set(rows.map(r=>r.field+r.year)).size};
}
export function links(rows, row) {
  return {shared:rows.filter(r=>r.year===row.year && r.field===row.field && r.id!==row.id),
    again:rows.filter(r=>r.id===row.id && r.slug!==row.slug)};
}
export function serialize(filters, slug) {
  const params=new URLSearchParams();
  for(const k of keys) if(filters[k]) params.set(k,filters[k]);
  if(slug)params.set("award",slug);
  return "#"+params.toString();
}
export function exportCSV(rows) {
  const quote=v=>'"'+String(v??"").replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
  return [["Year","Field","Laureate","Prize share","Prize status","Birth city (current name)","Birth country (current name)",
    "Affiliations at award","Motivation","Source (Nobel Prize Outreach)"],
    ...rows.map(r=>[r.year,r.field,r.name,r.share,r.status,r.birth?.city,r.birth?.country,
      r.affiliations.map(a=>[a.name,a.city,a.country].filter(Boolean).join(", ")).join(" | "),r.motivation,r.facts])]
    .map(row=>row.map(quote).join(",")).join("\r\n")+"\r\n";
}
