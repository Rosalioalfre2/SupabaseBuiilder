"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSesion } from "@/lib/tienda";

export default function Inicio() {
  const { me } = useSesion();
  const router = useRouter();
  useEffect(() => {
    router.replace(me.rol ? "/pacientes" : me.superAdmin ? "/franquicias" : "/perfil");
  }, [me, router]);
  return null;
}
