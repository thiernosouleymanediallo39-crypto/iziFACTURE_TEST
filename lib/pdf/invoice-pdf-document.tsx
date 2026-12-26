import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { STATUS_CONFIG } from "@/components/invoices/status-badge";
import { montantEnLettres } from "@/lib/amount-in-words";
import type { ClientPriorBalanceSummary } from "@/lib/client-balance";
import { formatDateDMY } from "@/lib/dates";
import { computeLineTotal } from "@/lib/invoice-math";
import { formatMoney } from "@/lib/money";
import type { CompanySettings, InvoiceRecord } from "@/lib/mock-store";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: "#111827",
    backgroundColor: "#FFFFFF",
    paddingTop: 36,
    paddingBottom: 42,
    paddingHorizontal: 38,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    paddingBottom: 18,
  },
  brandColumn: {
    maxWidth: "56%",
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  logoImage: {
    width: 44,
    height: 44,
    objectFit: "contain",
    marginRight: 10,
  },
  monogramBox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  monogramText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
  },
  companyName: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  mutedLine: {
    fontSize: 8.5,
    color: "#6B7280",
    marginTop: 2,
  },
  invoiceMetaColumn: {
    alignItems: "flex-end",
    maxWidth: "42%",
  },
  docLabel: {
    fontSize: 8,
    color: "#9CA3AF",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    fontFamily: "Helvetica-Bold",
  },
  invoiceNumber: {
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
    marginTop: 3,
  },
  statusPill: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: "#F3F4F6",
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
  },
  datesBlock: {
    marginTop: 8,
    alignItems: "flex-end",
  },
  dateRow: {
    fontSize: 8.5,
    color: "#6B7280",
    marginTop: 2,
  },
  dateStrong: {
    color: "#111827",
    fontFamily: "Helvetica-Bold",
  },
  clientBox: {
    marginTop: 18,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#EFEFF2",
  },
  sectionEyebrow: {
    fontSize: 7.5,
    color: "#9CA3AF",
    textTransform: "uppercase",
    letterSpacing: 0.9,
    fontFamily: "Helvetica-Bold",
  },
  clientNameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginTop: 4,
    gap: 6,
  },
  clientName: {
    fontSize: 11.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  clientStatusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#4B5563",
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
  },
  clientStatusUnpaid: {
    backgroundColor: "#FFFFFF",
    borderColor: "#991B1B",
    color: "#991B1B",
  },
  clientStatusPaidDelivered: {
    backgroundColor: "#FFFFFF",
    borderColor: "#15803D",
    color: "#15803D",
  },
  clientStatusPaidNotDelivered: {
    backgroundColor: "#FFFFFF",
    borderColor: "#1D4ED8",
    color: "#1D4ED8",
  },
  table: {
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderBottomWidth: 1.5,
    borderBottomColor: "#9CA3AF",
  },
  th: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
    textTransform: "uppercase",
  },
  thCell: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    justifyContent: "center",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
  },
  tdCell: {
    paddingVertical: 9,
    paddingHorizontal: 8,
    justifyContent: "center",
  },
  cellDivider: {
    borderRightWidth: 1,
    borderRightColor: "#CBD5E1",
  },
  tableRowAlt: {
    backgroundColor: "#FAFAFB",
  },
  tableRowLast: {
    borderBottomWidth: 0,
  },
  colQty: { width: "14%" },
  colProduct: { width: "46%" },
  colPrice: { width: "20%" },
  colTotal: { width: "20%" },
  textCenter: { textAlign: "center" },
  textRight: { textAlign: "right" },
  cellDesc: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  cellMuted: {
    fontSize: 9,
    color: "#4B5563",
  },
  cellTotal: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  totalsWrapper: {
    marginTop: 16,
    alignItems: "flex-end",
  },
  totalsBox: {
    width: 240,
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
  },
  totalLabel: {
    fontSize: 9,
    color: "#6B7280",
  },
  totalVal: {
    fontSize: 9.5,
    color: "#111827",
    fontFamily: "Helvetica-Bold",
  },
  grandTotalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginTop: 5,
    paddingTop: 7,
  },
  grandTotalLabel: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  grandTotalVal: {
    fontSize: 11.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  grandTotalUnpaid: {
    color: "#991B1B",
  },
  balanceBox: {
    marginTop: 8,
    padding: 9,
    borderRadius: 6,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#EFEFF2",
  },
  priorBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  priorTitle: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#5B21B6",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  priorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  priorText: {
    fontSize: 8.5,
    color: "#4C1D95",
  },
  priorBold: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#4C1D95",
  },
  priorTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#DDD6FE",
    marginTop: 5,
    paddingTop: 5,
  },
  priorTotalLabel: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#4C1D95",
  },
  priorTotalVal: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#5B21B6",
  },
  paidText: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#15803D",
  },
  remainingText: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#991B1B",
  },
  wordsBox: {
    marginTop: 18,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderLeftWidth: 2.5,
    borderLeftColor: "#111111",
    backgroundColor: "#FAFAFA",
  },
  wordsBoxUnpaid: {
    borderLeftColor: "#991B1B",
  },
  wordsText: {
    fontSize: 8.5,
    color: "#374151",
  },
  wordsAmount: {
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  paymentMethodsBox: {
    marginTop: 16,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#EFEFF2",
    backgroundColor: "#FFFFFF",
  },
  paymentLine: {
    fontSize: 8.5,
    color: "#374151",
    marginTop: 3,
  },
  notesBox: {
    marginTop: 12,
    fontSize: 8.5,
    color: "#6B7280",
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 38,
    right: 38,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 7,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#9CA3AF",
  },
});

interface InvoicePdfDocumentProps {
  invoice: InvoiceRecord;
  company: CompanySettings;
  priorBalance?: ClientPriorBalanceSummary;
}

export function InvoicePdfDocument({
  invoice,
  company,
  priorBalance,
}: InvoicePdfDocumentProps) {
  const statusLabel = STATUS_CONFIG[invoice.status].label;
  const isUnpaidOwed =
    invoice.status !== "draft" &&
    invoice.status !== "cancelled" &&
    invoice.status !== "paid_delivered" &&
    invoice.status !== "paid_not_delivered" &&
    (invoice.remainingAmount > 0 ||
      invoice.status === "sent" ||
      invoice.status === "delivered_not_paid" ||
      invoice.status === "partial_delivered" ||
      invoice.status === "partial_not_delivered" ||
      invoice.status === "overdue");

  const statusToneStyle = isUnpaidOwed
    ? styles.clientStatusUnpaid
    : invoice.status === "paid_delivered"
      ? styles.clientStatusPaidDelivered
      : invoice.status === "paid_not_delivered"
        ? styles.clientStatusPaidNotDelivered
        : {};

  const hasPaymentChannels = Boolean(
    company.waveNumber ||
      company.orangeMoneyNumber ||
      company.freeMoneyNumber ||
      company.bankDetails
  );

  return (
    <Document title={`Facture ${invoice.number} - ${company.name}`}>
      <Page size="A4" style={styles.page}>
        {/* En-tête émetteur + infos facture */}
        <View style={styles.header}>
          <View style={styles.brandColumn}>
            <View style={styles.logoRow}>
              {company.logoDataUrl ? (
                // eslint-disable-next-line jsx-a11y/alt-text
                <Image src={company.logoDataUrl} style={styles.logoImage} />
              ) : (
                <View style={styles.monogramBox}>
                  <Text style={styles.monogramText}>I</Text>
                </View>
              )}
              <View>
                <Text style={styles.companyName}>{company.name}</Text>
                {company.legalForm ? (
                  <Text style={styles.mutedLine}>{company.legalForm}</Text>
                ) : null}
              </View>
            </View>

            {company.address ? (
              <Text style={styles.mutedLine}>
                {company.address}
                {company.city ? `, ${company.city}` : ""}
                {company.country ? `, ${company.country}` : ""}
              </Text>
            ) : null}
            {company.phone || company.email ? (
              <Text style={styles.mutedLine}>
                {[company.phone, company.email].filter(Boolean).join(" · ")}
              </Text>
            ) : null}
            {company.taxId || company.rccm ? (
              <Text style={styles.mutedLine}>
                {[
                  company.taxId
                    ? `${company.taxIdLabel || "NINEA"} : ${company.taxId}`
                    : "",
                  company.rccm ? `RCCM : ${company.rccm}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            ) : null}
          </View>

          <View style={styles.invoiceMetaColumn}>
            <Text style={styles.docLabel}>FACTURE</Text>
            <Text style={styles.invoiceNumber}>{invoice.number}</Text>
            <View style={styles.datesBlock}>
              <Text style={styles.dateRow}>
                Émission :{" "}
                <Text style={styles.dateStrong}>
                  {formatDateDMY(invoice.issueDate)}
                </Text>
              </Text>
              <Text style={styles.dateRow}>
                Échéance :{" "}
                <Text style={styles.dateStrong}>
                  {formatDateDMY(invoice.dueDate)}
                </Text>
              </Text>
            </View>
          </View>
        </View>

        {/* Client + Statut bien visible au niveau du nom */}
        <View style={styles.clientBox}>
          <Text style={styles.sectionEyebrow}>FACTURÉ À</Text>
          <View style={styles.clientNameRow}>
            <Text style={styles.clientName}>{invoice.clientName}</Text>
            <Text style={[styles.clientStatusBadge, statusToneStyle]}>
              ({statusLabel})
            </Text>
          </View>
          {invoice.clientEmail || invoice.clientPhone ? (
            <Text style={styles.mutedLine}>
              {[invoice.clientEmail, invoice.clientPhone]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          ) : null}
          {invoice.clientAddress ? (
            <Text style={styles.mutedLine}>{invoice.clientAddress}</Text>
          ) : null}
        </View>

        {/* Lignes de facture : Quantité | Produit | Prix unitaire | Prix total */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <View style={[styles.thCell, styles.colQty, styles.cellDivider]}>
              <Text style={[styles.th, styles.textCenter]}>Quantité</Text>
            </View>
            <View style={[styles.thCell, styles.colProduct, styles.cellDivider]}>
              <Text style={styles.th}>Produit</Text>
            </View>
            <View style={[styles.thCell, styles.colPrice, styles.cellDivider]}>
              <Text style={[styles.th, styles.textRight]}>Prix unitaire</Text>
            </View>
            <View style={[styles.thCell, styles.colTotal]}>
              <Text style={[styles.th, styles.textRight]}>Prix total</Text>
            </View>
          </View>

          {invoice.items.map((item, idx) => {
            const isLast = idx === invoice.items.length - 1;
            const isAlt = idx % 2 === 1;
            return (
              <View
                key={item.id}
                style={[
                  styles.tableRow,
                  isAlt ? styles.tableRowAlt : {},
                  isLast ? styles.tableRowLast : {},
                ]}
              >
                <View style={[styles.tdCell, styles.colQty, styles.cellDivider]}>
                  <Text style={[styles.cellMuted, styles.textCenter]}>
                    {String(item.quantity)}
                  </Text>
                </View>
                <View
                  style={[styles.tdCell, styles.colProduct, styles.cellDivider]}
                >
                  <Text style={styles.cellDesc}>{item.description}</Text>
                </View>
                <View
                  style={[styles.tdCell, styles.colPrice, styles.cellDivider]}
                >
                  <Text style={[styles.cellMuted, styles.textRight]}>
                    {formatMoney(item.unitPrice, company.currency)}
                  </Text>
                </View>
                <View style={[styles.tdCell, styles.colTotal]}>
                  <Text style={[styles.cellTotal, styles.textRight]}>
                    {formatMoney(
                      computeLineTotal(item.quantity, item.unitPrice),
                      company.currency
                    )}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Totaux & acomptes */}
        <View style={styles.totalsWrapper}>
          <View style={styles.totalsBox}>
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>Sous-total HT</Text>
              <Text style={styles.totalVal}>
                {formatMoney(invoice.subtotal, company.currency)}
              </Text>
            </View>
            {(invoice.discountTotal ?? 0) > 0 ? (
              <View style={styles.totalLine}>
                <Text style={styles.totalLabel}>
                  Remise{" "}
                  {invoice.discountType === "percent" && invoice.discountValue
                    ? `(${invoice.discountValue} %)`
                    : "(fixe)"}
                </Text>
                <Text style={styles.paidText}>
                  - {formatMoney(invoice.discountTotal ?? 0, company.currency)}
                </Text>
              </View>
            ) : null}
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>TVA ({invoice.taxRate} %)</Text>
              <Text style={styles.totalVal}>
                {formatMoney(invoice.taxAmount, company.currency)}
              </Text>
            </View>
            <View style={styles.grandTotalLine}>
              <Text
                style={[
                  styles.grandTotalLabel,
                  isUnpaidOwed ? styles.grandTotalUnpaid : {},
                ]}
              >
                Total TTC
              </Text>
              <Text
                style={[
                  styles.grandTotalVal,
                  isUnpaidOwed ? styles.grandTotalUnpaid : {},
                ]}
              >
                {formatMoney(invoice.total, company.currency)}
              </Text>
            </View>

            {invoice.amountPaid > 0 ? (
              <View style={styles.balanceBox}>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLabel}>Déjà payé (acomptes)</Text>
                  <Text style={styles.paidText}>
                    {formatMoney(invoice.amountPaid, company.currency)}
                  </Text>
                </View>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLabel}>Reste à payer</Text>
                  <Text
                    style={
                      invoice.remainingAmount > 0
                        ? styles.remainingText
                        : styles.paidText
                    }
                  >
                    {formatMoney(invoice.remainingAmount, company.currency)}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </View>

        {/* Relevé de solde antérieur impayé du client (ex. reste d'acompte d'une commande précédente) */}
        {priorBalance && priorBalance.totalRemaining > 0 ? (
          <View style={styles.priorBox}>
            <Text style={styles.priorTitle}>
              Rappel — {priorBalance.label} non soldé
            </Text>
            {priorBalance.invoices.map((oldInv) => (
              <View key={oldInv.id} style={styles.priorRow}>
                <Text style={styles.priorText}>
                  Facture {oldInv.number} du {formatDateDMY(oldInv.issueDate)} (
                  {STATUS_CONFIG[oldInv.status].label}
                  {oldInv.amountPaid > 0
                    ? ` · Payé ${formatMoney(oldInv.amountPaid, company.currency)} / ${formatMoney(oldInv.total, company.currency)}`
                    : ""}
                  )
                </Text>
                <Text style={styles.priorBold}>
                  Reste {formatMoney(oldInv.remainingAmount, company.currency)}
                </Text>
              </View>
            ))}
            <View style={styles.priorTotalRow}>
              <Text style={styles.priorTotalLabel}>
                Total cumulé à régler par le client (cette facture + solde
                antérieur)
              </Text>
              <Text style={styles.priorTotalVal}>
                {formatMoney(priorBalance.cumulativeTotalDue, company.currency)}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Montant en lettres (usage légal UEMOA / CEMAC) */}
        <View
          style={[styles.wordsBox, isUnpaidOwed ? styles.wordsBoxUnpaid : {}]}
        >
          <Text style={styles.wordsText}>
            Arrêtée la présente facture à la somme de :{" "}
            <Text style={styles.wordsAmount}>
              {montantEnLettres(invoice.total, company.currency)}
            </Text>
            .
          </Text>
        </View>

        {/* Moyens de paiement configurés dans Paramètres */}
        {hasPaymentChannels ? (
          <View style={styles.paymentMethodsBox}>
            <Text style={styles.sectionEyebrow}>MOYENS DE PAIEMENT</Text>
            {company.waveNumber ? (
              <Text style={styles.paymentLine}>
                Wave : {company.waveNumber}
              </Text>
            ) : null}
            {company.orangeMoneyNumber ? (
              <Text style={styles.paymentLine}>
                Orange Money : {company.orangeMoneyNumber}
              </Text>
            ) : null}
            {company.freeMoneyNumber ? (
              <Text style={styles.paymentLine}>
                Mobile Money : {company.freeMoneyNumber}
              </Text>
            ) : null}
            {company.bankDetails ? (
              <Text style={styles.paymentLine}>
                Virement bancaire : {company.bankDetails}
              </Text>
            ) : null}
          </View>
        ) : null}

        {invoice.notes ? (
          <Text style={styles.notesBox}>Note : {invoice.notes}</Text>
        ) : null}

        <View style={styles.footer} fixed>
          <Text>{company.name}</Text>
          <Text>Facture générée avec IziFacture · Devise {company.currency}</Text>
        </View>
      </Page>
    </Document>
  );
}
