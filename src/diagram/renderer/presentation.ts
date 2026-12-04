import {displayText} from './geometry';
import type {DiagramNodeDto,DiagramContainerDto,DiagramEdgeDto,DiagramEdgeEndDto} from './types';
export interface PresentationLine {id:string;text:string;y:number;kind:string;}
/** Text is data throughout; wrapping never interprets an INTERLIS name. */
export function wrap(text:string,width=68):string[] {
 const lines:string[]=[];for(const line of displayText(text).split(/\r?\n/)){const characters=Array.from(line);if(!characters.length)lines.push('');while(characters.length)lines.push(characters.splice(0,width).join(''));}return lines;
}
export function presentation(node:DiagramNodeDto|DiagramContainerDto,settings:{attributeMode:string;showLocalEnumerationValues:boolean}) {
 const lines:PresentationLine[]=[],titleLines=wrap(node.label),stereotypes:string[]=[];
 const enumeration='declaredTypeKind' in node&&node.kind==='DOMAIN'&&node.declaredTypeKind==='ENUMERATION';
 if('compartments' in node&&node.kind!=='CLASS')stereotypes.push(enumeration?'enumeration':node.kind.toLowerCase());
 if('modifiers' in node&&node.modifiers?.includes('ABSTRACT'))stereotypes.push('abstract');
 let y=titleLines.length*18+12+stereotypes.length*20;
 if('compartments' in node)for(const compartment of node.compartments){
  if((settings?.attributeMode==='NONE'&&['ATTRIBUTES','ROLES'].includes(compartment.kind))||(compartment.kind==='ENUM_VALUES'&&node.kind!=='DOMAIN'&&settings?.showLocalEnumerationValues===false))continue;
  if(!compartment.members.length||(enumeration&&compartment.kind==='DETAILS'))continue;
  y+=12;
  for(const member of compartment.members){if(member.inherited&&settings?.attributeMode==='OWN')continue;const text=member.label+(member.overridden?' (EXTENDED)':'')+(member.typeLabel?' : '+member.typeLabel:'')+(member.cardinality?' '+member.cardinality:'')+(member.inherited?' [inherited]':'');
   for(const textLine of wrap(text)){lines.push({id:member.id,text:textLine,y,kind:compartment.kind});y+=18;}
  }
 }
 const all=[...titleLines,...stereotypes.map(value=>'«'+value+'»'),...lines.map(l=>l.text)],canvas=typeof document==='undefined'?undefined:document.createElement('canvas').getContext('2d');if(canvas)canvas.font='12px monospace';
 const width=Math.max(220,Math.ceil(Math.max(...all.map(t=>canvas?canvas.measureText(t).width:Array.from(t).length*7.3)))+28);
 return {lines,titleLines,stereotypes,width,height:Math.max(64,y+14)};
}
function endLabel(end:DiagramEdgeEndDto,showCardinality:boolean):string {
 const c=showCardinality?end.cardinality:null;
 const maximum=c?.maximum.kind==='unbounded'?'*':c?.maximum.value;
 const cardinality=c?(c.minimum===maximum?maximum:c.minimum+'..'+maximum):null;
 return displayText([end.roleName,cardinality].filter(Boolean).join(' '));
}

export interface EdgeLabels {
 readonly association:string;
 readonly source:string;
 readonly target:string;
}

export function edgeLabels(edge:DiagramEdgeDto,settings:{showAssociationNames:boolean;showRoleCardinalities:boolean},showRoles:boolean):EdgeLabels {
 const {label,kind,sourceEnd,targetEnd}=edge;
 const showName=settings.showAssociationNames&&(kind!=='ASSOCIATION_ROLE'||showRoles)
   &&label!==sourceEnd.roleName&&label!==targetEnd.roleName;
 return {
  association:showName?displayText(label):'',
  source:endLabel(sourceEnd,settings.showRoleCardinalities),
  target:endLabel(targetEnd,settings.showRoleCardinalities)
 };
}
