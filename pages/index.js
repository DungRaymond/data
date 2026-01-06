import { useRouter } from 'next/router'
import {Button, Link} from '@mui/material'
import axios from 'axios';


export function HomePage({gameName}) {
  const router = useRouter();

  return(
  <>
    <div id="mega" className="btn-bar">
      <Button>
        <Link href={gameName.megaParam}>Mega</Link>
      </Button>
      <Button>
        <Link href={gameName.megaline}>Mega Line</Link>
      </Button>
      <Button>
        <Link href={gameName.megaCombo}>Combo Mega</Link>
      </Button>
      <Button>
        <Link href={gameName.megaKmeans}>Mega Kmeans</Link>
      </Button>
      <Button>
        <Link href={gameName.megaSCheck}>Mega SCheck</Link>
      </Button>
    </div>
    <div id="super" className="btn-bar">
      <Button>
        <Link href={gameName.superParam}>Super</Link>
      </Button>
      <Button>
        <Link href={gameName.superLine}>Super Line</Link>
      </Button>
       <Button >
        <Link href={gameName.superCombo}>Combo Super</Link>
      </Button>
      <Button>
        <Link href={gameName.superKmeans}>Super Kmeans</Link>
      </Button>

    </div>
    <div id="power" className="btn-bar">
      <Button>
        <Link href={gameName.powerParam}>Power</Link>
      </Button>
      <Button>
        <Link href={gameName.powerline}>Power Line</Link>
      </Button>
      <Button >
        <Link href={gameName.powerCombo}>Combo Power</Link>
      </Button>
      <Button>
        <Link href={gameName.powerKmeans}>Power Kmeans</Link>
      </Button>
      <Button>
        <Link href={gameName.powerSCheck}>Power SCheck</Link>
      </Button>
    </div>
    <div id="lotto" className="btn-bar">
      <Button>
        <Link href={gameName.lottoParam}>lotto</Link>
      </Button>
      <Button>
        <Link href={gameName.lottoline}>lotto Line</Link>
      </Button>
      <Button >
        <Link href={gameName.lottoCombo}>Combo lotto</Link>
      </Button>
      <Button>
        <Link href={gameName.lottoKmeans}>lotto Kmeans</Link>
      </Button>
      <Button>
        <Link href={gameName.lottoSCheck}>lotto SCheck</Link>
      </Button>
    </div>

    
    <style jsx>{
      `
      .btn-bar {
        display: flex;
        justify-content: center;
      }
      /* Material style */
      button {
        border: none;
        cursor: pointer;
        color: white;
        padding: 15px 40px;
        border-radius: 2px;
        font-size: 22px;
        box-shadow: 2px 2px 4px rgba(0, 0, 0, .4);
        background: #2196F3;
      }
      
      /* Ripple super */
      button{
        position: relative;
        overflow: hidden;
      }
      
      button:after {
        content: '';
        position: absolute;
        top: 50%;
        left: 50%;
        width: 5px;
        height: 5px;
        background: rgba(255, 255, 255, .5);
        opacity: 0;
        border-radius: 100%;
        transform: scale(1, 1) translate(-50%);
        transform-origin: 50% 50%;
      }
      
      @keyframes ripple {
        0% {
          transform: scale(0, 0);
          opacity: 1;
        }
        20% {
          transform: scale(25, 25);
          opacity: 1;
        }
        100% {
          opacity: 0;
          transform: scale(40, 40);
        }
      }
      
      button:focus:not(:active)::after {
        animation: ripple 1s ease-out;
      }
      
      `
    }</style>
  </>
  )
}


export async function getServerSideProps(context) {
  let gameName = { 
      megaParam: "",
      powerParam: "",
      superParam: "",
      lottoParam: "",
      megaline: "/mega/linechart",
      powerline: "/power/linechart",
      superLine: "/super/linechart",
      lottoline: "/lotto/linechart",
      megaCombo: "/mega/combo",
      powerCombo: "/power/combo",
      superCombo: "/super/combo",
      lottoCombo: "/lotto/combo",
      megaKmeans: "/mega/kmean",
      powerKmeans: "/power/kmean",
      superKmeans: "/super/kmean",
      lottoKmeans: "/lotto/kmean",
      powerSCheck: "/power/filter",
      megaSCheck: "/mega/filter",
      lottoSCheck: "/lotto/filter"

    };
  try {
    const res = await axios.get(process.env.basepath + "/api/gameName");
    gameName.megaParam = "/mega/0-" + (res.data.mega - 27) + "-" + res.data.mega
    gameName.powerParam = "/power/0-" + (res.data.power - 24) + "-" + res.data.power
    gameName.superParam = "/super/0-" + (res.data.power - 36) + "-" + res.data.power
    gameName.lottoParam = "/lotto/0-" + (res.data.lotto - 12) + "-" + res.data.lotto
  } catch (error) {
    console.error(error);
  }
  return {
    props: { gameName }
  };
  
}

export default HomePage


