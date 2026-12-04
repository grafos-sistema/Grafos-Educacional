import type { Metadata } from "next";
import { getMunicipalityConfig } from "@/config/municipality.config";
import MunicipalInstitutionalPreview from "./MunicipalInstitutionalPreview";

export const metadata: Metadata = {
  title: "Prefeitura de Cururupu | Portal da Educação",
  description:
    "Prévia de um portal institucional municipal para aproximar escolas, estudantes e famílias.",
  robots: {
    index: false,
    follow: false,
  },
};

const previewMunicipality = {
  name: "Prefeitura de Cururupu",
  shortName: "Cururupu",
  state: "MA",
  departmentName: "Secretaria Municipal de Educação",
  slogan: "Compromisso e ação por uma educação de qualidade.",
  logo: "/previews/cururupu-prefeitura.png",
  semedLogo: "/previews/cururupu-semed.png",
  contact: {},
  colors: {
    primary: "#155f83",
    secondary: "#267d9b",
    accent: "#e7b923",
  },
};

export default function MunicipalPreviewPage() {
  const config = getMunicipalityConfig();
  const isMunicipalityConfigured =
    process.env.NEXT_PUBLIC_DEPLOYMENT_TYPE === "MUNICIPALITY" &&
    config.shortName !== "Grafos";

  const municipality = isMunicipalityConfigured
    ? {
        name: config.name,
        shortName: config.shortName,
        state: config.state,
        slogan: config.slogan,
        departmentName: "Secretaria Municipal de Educação",
        logo:
          config.logo === "/logo-grafos.png" ? undefined : config.logo,
        semedLogo: config.semedLogo,
        contact: config.contact,
        colors: config.colors,
      }
    : previewMunicipality;

  return <MunicipalInstitutionalPreview municipality={municipality} />;
}
