export type InvoiceDisplayStatus =
  | "draft"
  | "sent"
  | "paid_delivered"
  | "paid_not_delivered"
  | "partial_delivered"
  | "partial_not_delivered"
  | "delivered_not_paid"
  | "overdue"
  | "cancelled";

export type PaymentMethod =
  | "Wave"
  | "Orange Money"
  | "Free Money"
  | "Espèces"
  | "Virement bancaire"
  | "Chèque";

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Wave",
  "Orange Money",
  "Free Money",
  "Espèces",
  "Virement bancaire",
  "Chèque",
];

export interface InvoicePayment {
  id: string;
  amount: number; // entier FCFA
  method: PaymentMethod;
  paidOn: string; // YYYY-MM-DD
  note?: string;
}

export interface MockInvoice {
  id: string;
  number: string;
  clientName: string;
  clientEmail: string;
  issueDate: string; // YYYY-MM-DD
  total: number; // Montant TTC entier en FCFA
  amountPaid: number; // Somme des paiements/acomptes en FCFA
  remainingAmount: number; // Reste à payer en FCFA
  status: InvoiceDisplayStatus;
}

export const DEMO_USER = {
  greeting: "Assalamu alaikum Koto Thierno",
  companyName: "IziFacture",
};

export const DASHBOARD_KPI_STATS = {
  totalCollected: {
    title: "Total Encaissé",
    amount: 4_500_000,
    subtitle: "+20.1% par rapport au mois dernier",
  },
  pendingInvoices: {
    title: "Factures en Attente",
    amount: 1_250_000,
    subtitle: "15 factures envoyées",
  },
  overdueInvoices: {
    title: "En Retard",
    amount: 450_000,
    subtitle: "3 factures en retard",
  },
  newClients: {
    title: "Nouveaux Clients",
    value: "+12",
    subtitle: "+5% ce mois-ci",
  },
};
