// Filters use the same keys as public share links. Leave out "award" for the first matching record.
export const examples = [
  {label:"Born in Canada",country:"Canada",award:"physics-2018-strickland"},
  {label:"At Canadian institutions",based:"Canada",award:"physics-2024-hinton"},
  {label:"Insulin",q:"insulin"},
  {label:"Across borders",kind:"across"},
  {label:"Repeat winners",kind:"repeat",award:"chemistry-1911-marie-curie"},
];
export const firstAward = "physics-2018-strickland";
export const pageSize = 12;
