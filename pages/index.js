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
        <Link href={gameName.megaKmeans}>Combo Kmeans</Link>
      </Button>
    </div>
    <div id="power" className="btn-bar">
      <Button>
        <Link href={gameName.magicParam}>Magic</Link>
      </Button>
      <Button>
        <Link href={gameName.magicLine}>Magic Line</Link>
      </Button>
       <Button >
        <Link href={gameName.magicCombo}>Combo Magic</Link>
      </Button>
      <Button>
        <Link href={gameName.magicKmeans}>Magic Kmeans</Link>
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
      
      /* Ripple magic */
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
      magicParam: "",
      megaline: "/mega/linechart",
      powerline: "/power/linechart",
      magicLine: "/magic/linechart",
      megaCombo: "/combo/mega",
      powerCombo: "/combo/power",
      magicCombo: "/combo/magic",
      megaKmeans: "/mega/kmean",
      powerKmeans: "/power/kmean",
      magicKmeans: "/magic/kmean"

    };
  try {
    const res = await axios.get(process.env.basepath + "/api/gameName");
    gameName.megaParam = "/mega/0-" + (res.data.mega - 27) + "-" + res.data.mega
    gameName.powerParam = "/power/0-" + (res.data.power - 36) + "-" + res.data.power
    gameName.magicParam = "/magic/0-" + (res.data.power - 36) + "-" + res.data.power
  } catch (error) {
    console.error(error);
  }
  return {
    props: { gameName }
  };
  
}

export default HomePage


