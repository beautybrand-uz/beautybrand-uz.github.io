import { createContext } from "react";
import type { Item } from "./data";

/** Все товары магазина (без архива) — для подбора в уведомлениях, историях и настройках */
export const GoodsContext = createContext<Item[]>([]);
