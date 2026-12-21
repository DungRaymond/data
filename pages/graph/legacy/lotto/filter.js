import { TripletCheckerPage } from "../../../../modules/TripletCheckerPage";

const config = {
  title: "Lotto Triplet Checker",
  homePath: "/graph/legacy",
  homeLabel: "← Legacy",
  sampleData: [
    { term: "00020", jackpot: ["02", "06", "20", "26", "32"] },
    { term: "00028", jackpot: ["05", "11", "16", "20", "34"] },
    { term: "00057", jackpot: ["01", "14", "19", "25", "27"] },
    { term: "00159", jackpot: ["08", "14", "16", "19", "29"] },
    { term: "00388", jackpot: ["06", "07", "10", "28", "35"] },
  ],
};

export default function Page() {
  return <TripletCheckerPage config={config} />;
}
