import { PrismaClient, RoleCode, ModuleScope, ModuleStatus } from '../src/generated/prisma/client.cjs';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') && !databaseUrl?.startsWith('postgres://')) {
  throw new Error('DATABASE_URL must be a PostgreSQL connection string from Supabase');
}
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl })
});

async function main() {
  const plan = await prisma.plan.upsert({
    where: { code: 'starter' },
    update: {},
    create: { code: 'starter', name: 'Essentiel', priceXaf: 15000, maxBranches: 2, maxUsers: 10 }
  });
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo-gabon' },
    update: {},
    create: { name: 'Commerce Démo Gabon', slug: 'demo-gabon', phone: '+24166000001' }
  });
  await prisma.subscription.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: { tenantId: tenant.id, planId: plan.id }
  });
  await prisma.branch.upsert({
    where: { id: 'demo-main' },
    update: {},
    create: { id: 'demo-main', tenantId: tenant.id, name: 'Agence principale', address: 'Quartier Louis, Libreville', phone: '+24166000001' }
  });
  const passwordHash = await bcrypt.hash('Demo2026!', 12);
  await prisma.user.upsert({
    where: { email: 'owner@demo.ga' },
    update: {},
    create: { tenantId: tenant.id, branchId: 'demo-main', roleCode: RoleCode.OWNER, name: 'Alice Mba', email: 'owner@demo.ga', phone: '+24166000002', passwordHash }
  });

  const modules = [
    ['debts', 'Cahier des dettes', 'WalletCards', '#009E60'],
    ['motel', 'Motel', 'BedDouble', '#3A75C4'],
    ['tontine', 'Tontine', 'UsersRound', '#FCD116'],
    ['garage', 'Garages', 'Wrench', '#009E60'],
    ['rent', 'Loyer', 'House', '#3A75C4'],
    ['appointments', 'Rendez-vous', 'CalendarDays', '#009E60'],
    ['school', 'Scolarité', 'GraduationCap', '#FCD116'],
    ['shop', 'Boutique', 'ShoppingBag', '#009E60'],
    ['wash', 'Lavage auto', 'CarFront', '#3A75C4'],
    ['pharmacy', 'Pharmacie', 'Cross', '#009E60'],
    ['bar', 'Bar', 'GlassWater', '#FCD116'],
    ['restaurant', 'Restaurant', 'Utensils', '#3A75C4'],
    ['land', 'Terrain', 'MapPinned', '#009E60'],
    ['artisans', 'Artisans', 'Hammer', '#FCD116']
  ] as const;
  const moduleFields: Record<string, object[]> = {
    debts: [
      { key: 'customer', label: 'Nom du client', type: 'text', required: true },
      { key: 'amount', label: 'Montant dû (FCFA)', type: 'number', required: true },
      { key: 'dueDate', label: 'Date d’échéance', type: 'date', required: false },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'paid_amount', label: 'Montant déjà payé (FCFA)', type: 'number', required: false },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false }
    ],
    motel: [
      { key: 'guest', label: 'Nom du client', type: 'text', required: true },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'room', label: 'Chambre', type: 'text', required: true },
      { key: 'check_in', label: 'Date d’arrivée', type: 'date', required: true },
      { key: 'check_out', label: 'Date de départ', type: 'date', required: true },
      { key: 'amount', label: 'Montant total (FCFA)', type: 'number', required: true },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ['Réservée', 'En cours', 'Terminée', 'Annulée'] }
    ],
    tontine: [
      { key: 'group', label: 'Nom de la tontine', type: 'text', required: true },
      { key: 'member', label: 'Nom du membre', type: 'text', required: true },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'operation', label: 'Opération', type: 'select', required: true, options: ['Cotisation', 'Versement reçu'] },
      { key: 'amount', label: 'Montant (FCFA)', type: 'number', required: true },
      { key: 'operation_date', label: 'Date', type: 'date', required: true },
      { key: 'round', label: 'Tour', type: 'number', required: false }
    ],
    garage: [
      { key: 'customer', label: 'Nom du client', type: 'text', required: true },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'vehicle', label: 'Véhicule', type: 'text', required: true },
      { key: 'registration', label: 'Immatriculation', type: 'text', required: false },
      { key: 'repair', label: 'Travaux à effectuer', type: 'textarea', required: true },
      { key: 'parts_cost', label: 'Coût des pièces (FCFA)', type: 'number', required: false },
      { key: 'labor_cost', label: 'Coût de la main-d’œuvre (FCFA)', type: 'number', required: true },
      { key: 'due_date', label: 'Date de livraison prévue', type: 'date', required: false },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ['À diagnostiquer', 'En réparation', 'Prêt', 'Livré'] }
    ],
    rent: [
      { key: 'property', label: 'Logement ou local', type: 'text', required: true },
      { key: 'tenant', label: 'Nom du locataire', type: 'text', required: true },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'monthly_rent', label: 'Loyer mensuel (FCFA)', type: 'number', required: true },
      { key: 'due_date', label: 'Prochaine échéance', type: 'date', required: true },
      { key: 'paid_amount', label: 'Montant payé (FCFA)', type: 'number', required: false },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false }
    ],
    appointments: [
      { key: 'customer', label: 'Nom du client', type: 'text', required: true },
      { key: 'service', label: 'Service demandé', type: 'text', required: true },
      { key: 'date', label: 'Date du rendez-vous', type: 'date', required: true },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ['Demandé', 'Confirmé', 'Terminé', 'Annulé'] }
    ],
    school: [
      { key: 'student', label: 'Nom de l’élève', type: 'text', required: true },
      { key: 'class', label: 'Classe', type: 'text', required: true },
      { key: 'guardian', label: 'Parent ou responsable', type: 'text', required: false },
      { key: 'phone', label: 'Téléphone du responsable', type: 'phone', required: false },
      { key: 'school_year', label: 'Année scolaire', type: 'text', required: true },
      { key: 'fees', label: 'Frais de scolarité (FCFA)', type: 'number', required: true },
      { key: 'paid_amount', label: 'Montant payé (FCFA)', type: 'number', required: false }
    ],
    shop: [
      { key: 'product', label: 'Nom du produit', type: 'text', required: true },
      { key: 'sku', label: 'Référence', type: 'text', required: false },
      { key: 'category', label: 'Catégorie', type: 'text', required: false },
      { key: 'quantity', label: 'Quantité en stock', type: 'number', required: true },
      { key: 'price', label: 'Prix unitaire (FCFA)', type: 'number', required: true },
      { key: 'stock_threshold', label: 'Seuil d’alerte', type: 'number', required: false }
    ],
    wash: [
      { key: 'customer', label: 'Nom du client', type: 'text', required: false },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'vehicle', label: 'Véhicule', type: 'text', required: true },
      { key: 'service', label: 'Prestation', type: 'select', required: true, options: ['Lavage simple', 'Lavage complet', 'Nettoyage intérieur', 'Autre'] },
      { key: 'price', label: 'Prix (FCFA)', type: 'number', required: true },
      { key: 'date', label: 'Date', type: 'date', required: true }
    ],
    pharmacy: [
      { key: 'product', label: 'Nom du produit', type: 'text', required: true },
      { key: 'code', label: 'Code produit', type: 'text', required: false },
      { key: 'category', label: 'Catégorie', type: 'text', required: false },
      { key: 'quantity', label: 'Quantité en stock', type: 'number', required: true },
      { key: 'stock_threshold', label: 'Seuil d’alerte', type: 'number', required: false },
      { key: 'purchase_price', label: 'Prix d’achat (FCFA)', type: 'number', required: false },
      { key: 'sale_price', label: 'Prix de vente (FCFA)', type: 'number', required: true },
      { key: 'expiration_date', label: 'Date d’expiration', type: 'date', required: false }
    ],
    bar: [
      { key: 'product', label: 'Produit ou commande', type: 'text', required: true },
      { key: 'quantity', label: 'Quantité', type: 'number', required: true },
      { key: 'unit_price', label: 'Prix unitaire (FCFA)', type: 'number', required: true },
      { key: 'table', label: 'Table', type: 'text', required: false },
      { key: 'order_date', label: 'Date de commande', type: 'date', required: true },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ['En attente', 'Servie', 'Payée', 'Annulée'] }
    ],
    restaurant: [
      { key: 'customer', label: 'Nom du client', type: 'text', required: false },
      { key: 'table', label: 'Table', type: 'text', required: false },
      { key: 'order', label: 'Commande', type: 'textarea', required: true },
      { key: 'quantity', label: 'Nombre d’articles', type: 'number', required: true },
      { key: 'total', label: 'Total (FCFA)', type: 'number', required: true },
      { key: 'order_date', label: 'Date de commande', type: 'date', required: true },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ['En attente', 'En préparation', 'Servie', 'Payée', 'Annulée'] }
    ],
    land: [
      { key: 'plot_reference', label: 'Référence de la parcelle', type: 'text', required: true },
      { key: 'location', label: 'Localisation', type: 'text', required: true },
      { key: 'area', label: 'Superficie (m²)', type: 'number', required: true },
      { key: 'owner', label: 'Propriétaire', type: 'text', required: false },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'price', label: 'Prix (FCFA)', type: 'number', required: true },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ['Disponible', 'Réservée', 'Vendue'] }
    ],
    artisans: [
      { key: 'customer', label: 'Nom du client', type: 'text', required: true },
      { key: 'phone', label: 'Téléphone', type: 'phone', required: false },
      { key: 'service', label: 'Prestation demandée', type: 'text', required: true },
      { key: 'description', label: 'Description des travaux', type: 'textarea', required: false },
      { key: 'quote', label: 'Devis (FCFA)', type: 'number', required: false },
      { key: 'start_date', label: 'Date de début', type: 'date', required: false },
      { key: 'due_date', label: 'Date prévue de fin', type: 'date', required: false },
      { key: 'status', label: 'Statut', type: 'select', required: true, options: ['Devis', 'Accepté', 'En cours', 'Terminé', 'Payé'] }
    ],
  };
  const descriptions: Record<string, string> = {
    debts: 'Suivez les montants dus, les échéances et les coordonnées de vos clients.',
    motel: 'Gérez les réservations, les chambres et les séjours de vos clients.',
    tontine: 'Suivez les membres, les cotisations et les versements de vos tontines.',
    garage: 'Suivez les véhicules, les réparations et les coûts des interventions.',
    rent: 'Gérez vos biens, vos locataires et les échéances de loyer.',
    shop: 'Gardez une vue simple sur vos produits, quantités et prix.',
    appointments: 'Notez les demandes, les dates et le statut des rendez-vous.',
    school: 'Suivez les élèves, les classes et les frais de scolarité.',
    wash: 'Enregistrez les prestations de lavage et les véhicules pris en charge.',
    pharmacy: 'Suivez les produits, le stock et les dates d’expiration.',
    bar: 'Suivez les produits, les commandes et leur service.',
    restaurant: 'Gérez les commandes, les tables et le suivi de préparation.',
    land: 'Gérez les parcelles, leur localisation, leur prix et leur disponibilité.',
    artisans: 'Suivez les clients, les devis et l’avancement des travaux.'
  };
  for (const [slug, name, icon, color] of modules) {
    const definition = {
      description: descriptions[slug] ?? '',
      fields: moduleFields[slug] ?? [],
      entities: [{ slug: 'main', name }],
      version: 1
    };
    const module = await prisma.moduleDefinition.upsert({
      where: { slug }, update: { definition }, create: {
        slug, name, icon, color, scope: ModuleScope.GLOBAL, status: ModuleStatus.PUBLISHED,
        definition
      }
    });
    await prisma.tenantModule.upsert({
      where: { tenantId_moduleId: { tenantId: tenant.id, moduleId: module.id } },
      update: {},
      create: { tenantId: tenant.id, moduleId: module.id, active: ['debts', 'shop', 'appointments'].includes(slug) }
    });
  }
  console.log('Seed SMG terminé');
}

main().finally(() => prisma.$disconnect());
