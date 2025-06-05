import { useRouter } from 'next/router'
import {Button, Link} from '@mui/material'
import axios from 'axios';


export function HomePage({gameCount}) {
  const router = useRouter();

  return(
  <>
    <div className="btn-bar">
      <Button>
        <Link href={gameCount.megaParam}>Mega</Link>
      </Button>
      <Button>
        <Link href={gameCount.megaline}>Mega Line</Link>
      </Button>
      <Button>
        <Link href={gameCount.powerParam}>Power</Link>
      </Button>
      <Button>
        <Link href={gameCount.powerline}>Power Line</Link>
      </Button>
      <Button>
        <Link href={gameCount.power6Param}>Power 7</Link>
      </Button>

      <Button>
        <Link href={gameCount.power7line}>7 Line</Link>
      </Button>
    </div>
    <div className="btn-bar">
      <Button>
        <Link href='/combo/45'>Combo Mega</Link>
      </Button>
      <Button >
        <Link href='/combo/55'>Combo Power</Link>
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
  let gameCount = { 
      megaParam: "",
      powerParam: "",
      power6Param: "",
      megaline: "/45/linechart",
      powerline: "/55/linechart",
      power7line: "/56/linechart"
    };
  try {
    const res = await axios.get(process.env.basepath + "/api/gameCount");
    gameCount.megaParam = "/45/0-" + (res.data.mega - 27) + "-" + res.data.mega
    gameCount.powerParam = "/55/0-" + (res.data.power - 36) + "-" + res.data.power
    gameCount.power6Param = "/56/0-" + (res.data.power - 36) + "-" + res.data.power
  } catch (error) {
    console.error(error);
  }
  return {
    props: { gameCount }
  };
  
}

export default HomePage


