'use client'

import dynamic from "next/dynamic";

export const TacticalMap = dynamic(
  () => import("./TacticalMapClient"),
  { ssr: false }
);
