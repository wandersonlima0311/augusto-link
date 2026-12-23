import { useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import type { BioPageConfig, LeadFormConfig } from '../types';
import { DEFAULT_LEAD_FORM, normalizeLeadForm } from '../lib/leadForm';
import { LeadModal } from './LeadModal';

const inputClass = 'w-full min-h-[40px] px-3 py-2 text-sm bg-[#090D19] text-slate-100 border border-white/12 rounded-lg focus:outline-none focus:border-[#FF772E]';
type TextKey = Exclude<keyof LeadFormConfig, 'challengeRequired' | 'revenueOptions'>;
const groups: { title: string; fields: [TextKey, string][] }[] = [
  {title: 'Cabeçalho', fields: [['eyebrow','Texto acima do título (vazio usa o CTA)'], ['title','Título do formulário']]},
  {title: 'Campos de contato', fields: [['nameLabel','Rótulo do nome'], ['namePlaceholder','Exemplo do nome'], ['companyLabel','Rótulo da empresa'], ['companyPlaceholder','Exemplo da empresa'], ['whatsappLabel','Rótulo do WhatsApp'], ['whatsappPlaceholder','Exemplo do WhatsApp'], ['emailLabel','Rótulo do e-mail'], ['emailPlaceholder','Exemplo do e-mail']]},
  {title: 'Faturamento', fields: [['revenueLabel','Pergunta sobre faturamento'], ['revenuePlaceholder','Texto inicial da seleção']]},
  {title: 'Gargalo e envio', fields: [['challengeLabel','Rótulo do gargalo'], ['challengePlaceholder','Exemplo de resposta'], ['submitLabel','Texto do botão de envio']]},
  {title: 'Confirmação', fields: [['successTitle','Título de confirmação'], ['successMessage','Mensagem de confirmação'], ['successWhatsappLabel','Botão de WhatsApp'], ['successBackLabel','Botão para voltar à bio']]},
];

export function LeadFormEditor({config,onChange}: {config: BioPageConfig; onChange: (value: LeadFormConfig) => void}) {
  const [preview,setPreview] = useState(false);
  const form = config.leadForm || DEFAULT_LEAD_FORM;
  const update = <K extends keyof LeadFormConfig,>(key: K, value: LeadFormConfig[K]) => onChange({...form,[key]:value});
  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="text-base font-semibold">Configuração do formulário</h3><p className="text-xs text-slate-400 mt-1">Personalize os textos, campos e opções. Nome, empresa, WhatsApp, e-mail e faturamento são obrigatórios.</p></div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPreview(true)} className="inline-flex items-center gap-2 px-3 py-2 border border-white/15 rounded-lg text-xs hover:bg-white/5"><Eye size={15}/> Prévia</button>
          <button type="button" onClick={() => {if(window.confirm('Restaurar os textos e opções padrão do formulário?')) onChange({...DEFAULT_LEAD_FORM,revenueOptions:[...DEFAULT_LEAD_FORM.revenueOptions]});}} className="inline-flex items-center gap-2 px-3 py-2 border border-white/15 rounded-lg text-xs hover:bg-white/5"><RotateCcw size={15}/> Restaurar</button>
        </div>
      </div>
      {groups.map(group => <section key={group.title} className="border border-white/10 rounded-xl p-4 space-y-3">
        <h4 className="font-semibold text-sm text-white">{group.title}</h4>
        {group.fields.map(([key,label]) => <label key={key} className="block text-xs text-slate-300 space-y-1.5">
          <span>{label}</span>
          {key === 'successMessage' || key === 'challengePlaceholder' ? <textarea rows={3} className={inputClass} maxLength={500} value={form[key]} onChange={e=>update(key,e.target.value)}/> : <input className={inputClass} maxLength={160} value={form[key]} onChange={e=>update(key,e.target.value)}/>}
        </label>)}
        {group.title === 'Faturamento' && <label className="block text-xs text-slate-300 space-y-1.5"><span>Opções de faturamento (uma por linha, até 20)</span><textarea rows={9} className={inputClass} maxLength={2020} value={form.revenueOptions.join('\n')} onChange={e=>update('revenueOptions',e.target.value.split('\n'))}/><span className="block text-slate-400">Você pode adicionar, remover, editar e reorganizar as opções.</span></label>}
        {group.title === 'Gargalo e envio' && <label className="flex gap-2 items-center text-xs text-slate-300"><input type="checkbox" checked={form.challengeRequired} onChange={e=>update('challengeRequired',e.target.checked)}/> Tornar o gargalo obrigatório</label>}
      </section>)}
      <p className="text-xs text-slate-400">Use “Publicar alterações” para deixar a configuração disponível na página pública.</p>
      <LeadModal open={preview} onClose={()=>setPreview(false)} config={{...config,leadForm:normalizeLeadForm(form)}} initialInterest={config.primaryCtaLabel} isDemoPreview />
    </div>
  );
}
