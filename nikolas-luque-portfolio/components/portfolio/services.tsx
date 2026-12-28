import { AppWindow, ArrowUpRight, BriefcaseBusiness, Check, Layers3, Orbit, Workflow } from "lucide-react";
import { services, serviceLink } from "@/lib/services";
import "./services.css";

const icons = { web: AppWindow, crm: BriefcaseBusiness, automation: Workflow, notion: Layers3, "3d": Orbit };

export function PortfolioServices() {
  return <>
    <div className="services-grid">{services.map(service => { const Icon = icons[service.id]; return <article key={service.id} className={`service-card service-${service.id} reveal`}>
      <div className="service-head"><Icon size={26} strokeWidth={1.6}/><h3>{service.name}</h3></div>
      <p>{service.description}</p>
      <ul>{service.features.map(feature => <li key={feature}><Check size={17}/>{feature}</li>)}</ul>
      <div className="service-foot"><div><strong>{service.price}</strong><small>{service.note}</small></div>
        <a href={serviceLink(service.name)} target="_blank" rel="noopener noreferrer" aria-label={`Consultar por ${service.name} en WhatsApp`}>Consultar <ArrowUpRight size={17}/></a></div>
    </article>; })}</div>
    <p className="services-note">Precios referenciales de lanzamiento. La cotización final depende de lo que necesites. El dominio propio se paga aparte.</p>
  </>;
}
