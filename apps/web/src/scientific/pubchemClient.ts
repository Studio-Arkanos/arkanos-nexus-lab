import { PubChemDataProvider } from "@nexus-lab/data-sources";
import { pubchemCacheStore } from "@/storage/pubchemCache";

export const pubchemProvider = new PubChemDataProvider({
  cache: pubchemCacheStore,
});
