import type { Metadata } from "next";
import Shop from "./Shop";

type SearchParams = Promise<{ section?: string | string[] }>;

function isTraining(section: string | string[] | undefined) {
  return section === "wrayfitness";
}

export async function generateMetadata({searchParams}:{searchParams:SearchParams}):Promise<Metadata>{
  const {section}=await searchParams;
  return isTraining(section)
    ? {title:"WrayFitness PT & Group Shop | Hall Farm Gym",description:"Pay for personal training and group training sessions at Hall Farm Gym.",alternates:{canonical:"/shop?section=wrayfitness"}}
    : {title:"Hall Farm Gym Fridge Shop",description:"Pay for items at Hall Farm Gym.",robots:{index:false,follow:false}};
}

export default async function ShopPage({searchParams}:{searchParams:SearchParams}){
  const {section}=await searchParams;
  const selected=isTraining(section)?"wrayfitness":"gym";
  return <Shop key={selected} section={selected}/>;
}
