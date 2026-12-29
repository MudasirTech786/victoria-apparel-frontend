import Link from "next/link";
import { ArrowLeft, ArrowRight, Construction, Database, FilePlus2 } from "lucide-react";
import { notFound } from "next/navigation";

const moduleNames: Record<string, string> = {
  customers: "Customers", quotations: "Quotations", "sales-orders": "Sales Orders", invoices: "Invoices", payments: "Payments",
  "production-orders": "Production Orders", "job-cards": "Job Cards", "production-tracking": "Production Tracking", "quality-control": "Quality Control",
  "raw-materials": "Raw Materials", "finished-products": "Finished Products", "stock-management": "Stock Management", suppliers: "Suppliers", purchases: "Purchases",
  "product-catalog": "Product Catalog", categories: "Categories", materials: "Materials", "printing-types": "Printing Types",
  employees: "Employees", reports: "Reports", settings: "Settings", profile: "My Profile",
};

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const name = moduleNames[module];
  if (!name) notFound();

  return <main className="module-content"><div className="module-breadcrumb"><Link href="/dashboard"><ArrowLeft size={14}/> Dashboard</Link><ArrowRight size={13}/><span>{name}</span></div><section className="module-placeholder"><div className="module-icon"><Construction size={23}/></div><p className="eyebrow-small">VICTORIA APPAREL ERP</p><h1>{name}</h1><p className="module-lead">This module is ready for its workflow and live business data.</p><div className="module-note"><Database size={16}/><span><b>Awaiting API connection</b><small>No business records are being shown here yet. Connect the {name.toLowerCase()} endpoints to enable this workspace.</small></span></div><div className="module-actions"><Link className="button-secondary" href="/dashboard"><ArrowLeft size={15}/> Back to dashboard</Link><button className="button-primary" disabled><FilePlus2 size={15}/> Create {name.endsWith("s") ? name.slice(0, -1) : name}</button></div></section></main>;
}
