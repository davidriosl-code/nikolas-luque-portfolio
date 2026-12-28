/** Servicios y precios de Nikolas. Se cambian aquí y se actualizan en la portada y en Business Solutions. */
export type Service = {
  id: "web" | "crm" | "automation" | "notion" | "3d";
  label: string; name: string; price: string; note: string; description: string; features: string[];
};

export const services: Service[] = [
  { id: "web", label: "PÁGINA WEB", name: "Página web para negocios", price: "S/350", note: "Precio de lanzamiento", description: "Una página con tus servicios, precios y horario, para que tus clientes pidan o reserven por WhatsApp.", features: ["Pedidos o citas por WhatsApp", "Se ve bien en celular y computadora", "Dos rondas de cambios"] },
  { id: "crm", label: "CRM PERSONALIZADO", name: "CRM para negocios", price: "Desde S/399", note: "Según el alcance", description: "Organiza clientes, oportunidades comerciales, tareas y seguimiento de ventas en un solo lugar.", features: ["Pipeline comercial", "Seguimiento de clientes", "Panel de indicadores"] },
  { id: "automation", label: "AUTOMATION SYSTEMS", name: "Automatizaciones", price: "Desde S/899", note: "Según el alcance", description: "Conecta herramientas y reduce tareas manuales con flujos diseñados a medida.", features: ["Integraciones mediante API", "Alertas y seguimiento", "Procesos automatizados"] },
  { id: "notion", label: "NOTION WORKSPACE", name: "Plantillas Notion", price: "Desde S/49", note: "Según la plantilla", description: "Espacios de trabajo reutilizables para administrar finanzas, operaciones y productividad.", features: ["Panel financiero", "Gestión de proyectos", "Documentación y guías"] },
  { id: "3d", label: "DISEÑO 3D", name: "Escenas 3D para tu web", price: "A cotizar", note: "Según la escena", description: "Tu producto o personaje se mueve dentro de la página, con luz, efectos y animación.", features: ["Animación en Blender", "Escena interactiva en la web", "Versión ligera para celular"] },
];

export const serviceLink = (name: string) => `https://wa.me/51974988237?text=${encodeURIComponent(`Hola Nikolas, quiero información sobre ${name}. Mi negocio es: `)}`;
