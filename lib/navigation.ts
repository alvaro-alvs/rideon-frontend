import {
  Bike,
  Building2,
  Cpu,
  CreditCard,
  History,
  LayoutDashboard,
  Radar,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

import { isManager, isMasterAdmin, isSecurityAdmin } from "@/lib/auth";

export type NavGroup = "features" | "management";

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  description: string;
  keywords?: string[];
};

export type NavSection = {
  id: string;
  title: string;
  group: NavGroup;
  items: NavItem[];
};

export type PageMeta = {
  title: string;
  category: string;
  icon: LucideIcon;
};

export type QuickSearchEntry = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  category: string;
  icon: LucideIcon;
  badge?: string;
  keywords?: string[];
};

export const SETTINGS_NAV_ITEM: NavItem = {
  id: "settings",
  label: "Configurações",
  href: "/dashboard/settings",
  icon: Settings,
  description: "Perfil, alertas, segurança e preferências da conta",
  keywords: ["conta", "perfil", "senha", "segurança", "notificações"],
};

export function getNavigationSections(
  role: string | undefined,
  options?: { occActiveBadge?: string },
): NavSection[] {
  const master = isMasterAdmin(role);
  const manager = isManager(role);
  const occBadge = options?.occActiveBadge || "Central";

  if (master) {
    return [
      {
        id: "monitoring",
        title: "Monitoramento",
        group: "features",
        items: [
          {
            id: "overview",
            label: "Visão Geral",
            href: "/dashboard",
            icon: LayoutDashboard,
            description: "Mapa ao vivo, telemetria e status da operação",
            keywords: ["mapa", "tempo real", "dashboard", "painel"],
          },
          {
            id: "occurrences",
            label: "Ocorrências",
            href: "/admin/ocorrencias",
            icon: ShieldAlert,
            badge: occBadge,
            description: "Central de incidentes, alertas críticos e tratativas",
            keywords: ["alertas", "central", "emergencia", "sinistro", "roubo"],
          },
          {
            id: "geofences",
            label: "Cercas & Proteção",
            href: "/dashboard/geofences",
            icon: Radar,
            description: "Áreas monitoradas, regras de entrada/saída e proteção",
            keywords: ["geofence", "perimetro", "area", "anti-furto"],
          },
          {
            id: "history",
            label: "Trajetos",
            href: "/dashboard/history",
            icon: History,
            description: "Rotas percorridas, paradas e velocidades registradas",
            keywords: ["rotas", "historico", "viagens", "playback"],
          },
        ],
      },
      {
        id: "operational-management",
        title: "Gestão Operacional",
        group: "management",
        items: [
          {
            id: "customers",
            label: "Clientes",
            href: "/admin/customers",
            icon: Users,
            badge: "Global",
            description: "Cadastro, contratos e acompanhamento de clientes",
            keywords: ["pilotos", "riders", "usuarios", "carteira"],
          },
          {
            id: "vehicles",
            label: "Veículos & Frota",
            href: "/admin/vehicles",
            icon: Bike,
            badge: "Global",
            description: "Frota global, placas, vínculos e comandos",
            keywords: ["motos", "carros", "placas", "frota"],
          },
          {
            id: "devices",
            label: "Equipamentos",
            href: "/admin/devices",
            icon: Cpu,
            badge: "Global",
            description: "Rastreadores GPS, IMEI, chips e conectividade",
            keywords: ["gps", "imei", "rastreador", "hardware", "sim"],
          },
        ],
      },
      {
        id: "administrative-management",
        title: "Gestão Administrativa",
        group: "management",
        items: [
          {
            id: "financial",
            label: "Financeiro",
            href: "/admin/financial",
            icon: CreditCard,
            badge: "Global",
            description: "Cobranças, faturas, planos e inadimplência",
            keywords: ["faturas", "cobrancas", "planos", "pagamentos", "billing"],
          },
          {
            id: "security-audit",
            label: "Segurança & Acessos",
            href: "/admin/security",
            icon: ShieldCheck,
            badge: "Auditoria",
            description: "Auditoria de logins, IPs, geolocalização e dispositivos conectados",
            keywords: ["login", "auditoria", "ip", "dispositivos", "sessoes", "seguranca", "vpn"],
          },
          {
            id: "managers",
            label: "Gerentes",
            href: "/admin/managers",
            icon: UserCog,
            badge: "Master",
            description: "Gestores regionais, permissões e carteiras",
            keywords: ["gestores", "operadores", "admin"],
          },
          {
            id: "tenants",
            label: "Organizações",
            href: "/admin/tenants",
            icon: Building2,
            badge: "SaaS",
            description: "Tenants, white-label, domínios e identidade visual",
            keywords: ["white-label", "marca", "empresas", "saas"],
          },
        ],
      },
    ];
  }

  if (manager) {
    return [
      {
        id: "monitoring",
        title: "Monitoramento",
        group: "features",
        items: [
          {
            id: "overview",
            label: "Visão Geral",
            href: "/dashboard",
            icon: LayoutDashboard,
            description: "Mapa ao vivo, telemetria e status da operação",
            keywords: ["mapa", "tempo real", "dashboard", "painel"],
          },
          {
            id: "occurrences",
            label: "Ocorrências",
            href: "/admin/ocorrencias",
            icon: ShieldAlert,
            badge: occBadge,
            description: "Central de incidentes, alertas críticos e tratativas",
            keywords: ["alertas", "central", "emergencia", "sinistro", "roubo"],
          },
          {
            id: "geofences",
            label: "Cercas & Proteção",
            href: "/dashboard/geofences",
            icon: Radar,
            description: "Áreas monitoradas, regras de entrada/saída e proteção",
            keywords: ["geofence", "perimetro", "area", "anti-furto"],
          },
          {
            id: "history",
            label: "Trajetos",
            href: "/dashboard/history",
            icon: History,
            description: "Rotas percorridas, paradas e velocidades registradas",
            keywords: ["rotas", "historico", "viagens", "playback"],
          },
        ],
      },
      {
        id: "operational-management",
        title: "Gestão Operacional",
        group: "management",
        items: [
          {
            id: "customers",
            label: "Clientes",
            href: "/admin/customers",
            icon: Users,
            badge: "Carteira",
            description: "Clientes da sua carteira, contratos e vínculos",
            keywords: ["pilotos", "riders", "usuarios", "carteira"],
          },
          {
            id: "vehicles",
            label: "Veículos & Frota",
            href: "/admin/vehicles",
            icon: Bike,
            badge: "Frota",
            description: "Gestão de veículos, placas e comandos da frota",
            keywords: ["motos", "carros", "placas", "frota"],
          },
          {
            id: "devices",
            label: "Equipamentos",
            href: "/admin/devices",
            icon: Cpu,
            badge: "IMEI",
            description: "Rastreadores GPS, IMEI e status de comunicação",
            keywords: ["gps", "imei", "rastreador", "hardware"],
          },
        ],
      },
      {
        id: "administrative-management",
        title: "Gestão Administrativa",
        group: "management",
        items: [
          {
            id: "financial",
            label: "Financeiro",
            href: "/admin/financial",
            icon: CreditCard,
            badge: "Carteira",
            description: "Cobranças, faturas e planos da sua carteira",
            keywords: ["faturas", "cobrancas", "planos", "pagamentos"],
          },
          ...(isSecurityAdmin(role)
            ? [
                {
                  id: "security-audit",
                  label: "Segurança & Acessos",
                  href: "/admin/security",
                  icon: ShieldCheck,
                  badge: "Auditoria",
                  description: "Auditoria de logins, IPs, geolocalização e dispositivos conectados",
                  keywords: ["login", "auditoria", "ip", "dispositivos", "sessoes", "seguranca", "vpn"],
                },
              ]
            : []),
          {
            id: "tenants",
            label: "Organizações",
            href: "/admin/tenants",
            icon: Building2,
            badge: "Marca",
            description: "Personalização de marca e dados da organização",
            keywords: ["white-label", "marca", "empresa"],
          },
        ],
      },
    ];
  }

  // Cliente (Piloto / Rider)
  return [
    {
      id: "monitoring",
      title: "Monitoramento",
      group: "features",
      items: [
        {
          id: "overview",
          label: "Visão Geral",
          href: "/dashboard",
          icon: LayoutDashboard,
          description: "Localização em tempo real e status do veículo",
          keywords: ["mapa", "tempo real", "dashboard"],
        },
        {
          id: "geofences",
          label: "Cercas & Proteção",
          href: "/dashboard/geofences",
          icon: Radar,
          description: "Cercas virtuais e alertas de proteção",
          keywords: ["geofence", "perimetro", "anti-furto"],
        },
        {
          id: "history",
          label: "Histórico",
          href: "/dashboard/history",
          icon: History,
          description: "Rotas percorridas, paradas e velocidades",
          keywords: ["rotas", "trajetos", "viagens"],
        },
      ],
    },
    {
      id: "my-account",
      title: "Minha Conta",
      group: "management",
      items: [
        {
          id: "vehicles",
          label: "Meus Veículos",
          href: "/dashboard/vehicles",
          icon: Bike,
          description: "Garagem, cadastro de veículos e documentos",
          keywords: ["garagem", "motos", "placas"],
        },
        {
          id: "financial",
          label: "Financeiro",
          href: "/dashboard/financial",
          icon: CreditCard,
          description: "Faturas, assinaturas e comprovantes",
          keywords: ["faturas", "boletos", "pagamentos"],
        },
      ],
    },
  ];
}

export function getPageMeta(pathname: string, role?: string): PageMeta {
  const sections = getNavigationSections(role);
  for (const section of sections) {
    for (const item of section.items) {
      const isMatch =
        pathname === item.href ||
        (item.href !== "/dashboard" && pathname.startsWith(item.href));
      if (isMatch) {
        return {
          title: item.label,
          category: section.title,
          icon: item.icon,
        };
      }
    }
  }

  if (pathname.startsWith("/dashboard/settings")) {
    return {
      title: "Configurações",
      category: "Conta & Segurança",
      icon: Settings,
    };
  }

  if (pathname.startsWith("/dashboard/devices")) {
    return {
      title: "Dispositivos & Telemetria",
      category: "Monitoramento",
      icon: Cpu,
    };
  }

  return {
    title: "Painel de Controle",
    category: "Central RideOn",
    icon: LayoutDashboard,
  };
}

export function getQuickSearchEntries(role?: string): QuickSearchEntry[] {
  const sections = getNavigationSections(role);
  const isAdminOrMgr = isMasterAdmin(role) || isManager(role);

  const pageEntries: QuickSearchEntry[] = sections.flatMap((section) =>
    section.items.map((item) => ({
      id: item.id,
      title: item.label,
      subtitle: item.description,
      href: item.href,
      category: section.title,
      icon: item.icon,
      badge: item.badge,
      keywords: item.keywords,
    })),
  );

  const quickActions: QuickSearchEntry[] = [
    {
      id: "settings",
      title: SETTINGS_NAV_ITEM.label,
      subtitle: SETTINGS_NAV_ITEM.description,
      href: SETTINGS_NAV_ITEM.href,
      category: "Conta & Atalhos",
      icon: Settings,
      keywords: SETTINGS_NAV_ITEM.keywords,
    },
    {
      id: "security",
      title: "Central de Segurança",
      subtitle: "Autenticação, sessões ativas e privacidade",
      href: "/dashboard/settings#seguranca",
      category: "Conta & Atalhos",
      icon: Shield,
      keywords: ["senha", "sessoes", "privacidade", "seguranca"],
    },
  ];

  if (!isAdminOrMgr) {
    quickActions.push({
      id: "add-vehicle",
      title: "Cadastrar Novo Veículo",
      subtitle: "Adicione um novo veículo ao rastreamento",
      href: "/dashboard/vehicles?action=new",
      category: "Conta & Atalhos",
      icon: Bike,
      badge: "Novo",
      keywords: ["novo", "cadastrar", "garagem", "moto"],
    });
  }

  return [...pageEntries, ...quickActions];
}
