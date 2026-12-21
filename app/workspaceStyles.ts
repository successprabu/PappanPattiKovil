// Shared overrides for existing and newly issued account documents.
export const workspaceStyles = `
@media screen {
  #galleryStart {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 24px;background:#faf6ef;padding:18px;margin-inline:0}
  #galleryStart legend {font-weight:600;color:#771831}
  #galleryStart p {grid-column:1/-1;font-size:14px;margin:0;color:#705c56}
  #galleryStart label {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 8px;align-items:center;font-weight:600}
  #galleryStart label input {grid-column:1;max-width:none;font-weight:400}
  #galleryStart button.fieldMic,.transactionFields button.fieldMic {margin:0;border:none;border-radius:10px;height:44px;width:40px}
  .photoTitles label {grid-template-columns:64px minmax(0,1fr) auto}
  body.simpleLedger {background:#fff;max-width:none;padding:clamp(14px,2vw,32px)}
  body.simpleLedger #entry {width:100%;max-width:none;margin:0;padding:0;box-sizing:border-box}
  .simpleLedger #entry h3 {font-size:clamp(19px,2vw,24px);color:#791731;margin-bottom:18px}
  .simpleLedger #entry > button:first-child {padding:0;min-height:32px;margin-bottom:4px}
  #entry .transactionFields {grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 22px}
  #entry .transactionFields label {align-content:end}
  #entry .transactionFields label:has(.fieldMic){padding-right:48px}
  #entry .transactionFields .fieldMic {bottom:0}
  #entry .transactionFields :is(input,select){height:46px}
  #entry details {background:#faf6ef;border:0;padding:12px 16px}
  #entry #postEntry {padding:10px 26px;border-radius:10px}
  @media(max-width:830px){#entry .transactionFields{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:650px){
    #galleryStart,#entry .transactionFields{grid-template-columns:minmax(0,1fr);gap:12px}
    #galleryStart {padding:12px}
    #entry #postEntry {width:100%}
    .photoTitles label{grid-template-columns:minmax(0,1fr) auto}
    .photoTitles input{grid-column:1}
  }
  @media(min-width:831px) and (max-height:650px){
    body.simpleLedger {padding-block:12px}
    #entry .transactionFields{gap:10px 18px;margin-bottom:6px}
    .simpleLedger #entry h3{font-size:19px;margin-bottom:8px}
    #entry details{margin:6px 0;padding:9px 14px}
  }
  html[data-theme=dark]{color-scheme:dark;background:#19161b}
  html[data-theme=dark] body,
  html[data-theme=dark] body :is(form,details,fieldset,dialog,table,td,th,.entryCard,#saveBar,#galleryStart,#entry,#syncState,#summary,#voicePanel,#galleryStatus){
    background:#252128!important;color:#f6eee5!important;border-color:#534851!important
  }
  html[data-theme=dark] body :is(h2,h3,h4,p,small,b,strong,legend,summary,label,dt,dd,span,a,#destination,#saveStatus){color:#f7e1c7!important}
  html[data-theme=dark] body :is(input,textarea,select){color:#fff5eb!important;background:#18161c!important;border-color:#635762!important}
  html[data-theme=dark] body ::placeholder{color:#b8adb7}
  html[data-theme=dark] body button:not(:disabled){background:#92304e;color:white}
  html[data-theme=dark] body :is(.fieldMic,#entry > button:first-child,.entryCard button){background:#493340!important;color:#ffda9d!important}
  html[data-theme=dark] body #postEntry {background:#ae3458;color:white}
}
`;
