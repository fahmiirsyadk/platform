"use client"

import dynamic from "next/dynamic"

export const TripFinderLazy = dynamic(() => import("./trip-finder").then((module) => module.TripFinder))
