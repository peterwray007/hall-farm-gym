import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
 return ["","/personal-training","/groups","/calendar","/memberships","/shop"].map(path=>({url:"https://www.hallfarmgym.com"+path}))
}
