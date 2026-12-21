import { TripletCheckerPage } from "../../../../modules/TripletCheckerPage";

const config = {
  title: "Power Triplet Checker",
  homePath: "/graph/legacy",
  homeLabel: "← Legacy",
  sampleData: [
    { term: "00024", jackpot: ["07", "08", "27", "36", "44", "53"] },
    { term: "00068", jackpot: ["01", "07", "31", "35", "46", "55"] },
    { term: "00296", jackpot: ["03", "14", "34", "35", "40", "49"] },
    { term: "00703", jackpot: ["05", "11", "32", "35", "40", "52"] },
    { term: "01221", jackpot: ["05", "26", "28", "29", "33", "54"] },
  ],
};

export default function Page() {
  return <TripletCheckerPage config={config} />;
}
