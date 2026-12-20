/* =====================================================================
   FORMULADOR 2
   Del sistema NUEVO: siete pasos en el orden en que se arma un helado,
   cada parametro con sus ingredientes colgando debajo, el liquido que
   cierra el kilo solo y un desplegable por paso con la composicion
   escrita al lado.
   Del sistema VIEJO: la perilla del parametro se ARRASTRA (pedis la
   cifra y los ingredientes de esa casilla se mueven en proporcion, via
   moverEnProporcion), la cuota de cada ingrediente dentro de su casilla,
   el 📌 para clavar, el tope real de cada barra (topeDeIngrediente) y la
   Correccion automatica de azucares.
   No duplica el motor: cur.items en gramos sobre 1000, numeros de
   compute(), rangos de TYPES[cur.type], y refreshAll('ing') al final.
   ===================================================================== */
(function(){
const FDB=[["agua", "Agua", "Líquidos base", 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 1, 0, 1, "0% grasa"],
["agua_cascarilla", "Agua de infusión de cascarilla de cacao", "Líquidos base", 0, 0, 0, 0, 1, 0, 0, 100, 0, 0, 1, 0, 1, "0% grasa"],
["agua_tomillo", "Agua de infusión de tomillo limón", "Líquidos base", 0, 0, 0, 0, 0.5, 0, 0, 100, 0, 0, 1, 0, 1, "0% grasa"],
["leche_desnatada", "Leche desnatada", "Líquidos base", 0.25, 8.75, 0, 4.6, 9, 4.6, 0.92, 100, 0, 0, 1, 0, 1, "0.2% grasa"],
["leche_desn_sl", "Leche desnatada sin lactosa", "Líquidos base", 0.25, 4.15, 4.6, 0, 9, 4.6, 4.6, 100, 0, 0, 1, 0, 1, "0.2% grasa"],
["leche_oveja_desn", "Leche de oveja desnatada", "Líquidos base", 0.3, 11.2, 0, 5.1, 11.5, 5.1, 1, 100, 0, 0, 1, 0, 1, "0.3% grasa"],
["beb_almendra", "Bebida de almendra", "Líquidos base", 1.2, 0, 1, 0, 5, 1, 1, 100, 0, 0, 1, 0, 1, "1.2% grasa"],
["beb_avena", "Bebida de avena", "Líquidos base", 1.5, 0, 4, 0, 10, 4, 4, 100, 0, 0, 1, 0, 1, "1.5% grasa"],
["leche_semi", "Leche semidesnatada", "Líquidos base", 1.55, 8.95, 0, 4.6, 10.5, 4.6, 0.92, 100, 0, 0, 1, 0, 1, "1.6% grasa"],
["leche_semi_sl", "Leche semidesnatada sin lactosa", "Líquidos base", 1.55, 4.35, 4.6, 0, 10.5, 4.6, 4.6, 100, 0, 0, 1, 0, 1, "1.6% grasa"],
["beb_soja", "Bebida de soja", "Líquidos base", 1.8, 0, 1, 0, 7, 1, 1, 100, 0, 0, 1, 0, 1, "1.8% grasa"],
["beb_avellana", "Bebida de avellana", "Líquidos base", 2, 0, 3, 0, 5.65, 3, 3, 100, 0, 0, 1, 0, 1, "2% grasa"],
["leche", "Leche entera", "Líquidos base", 3.6, 8.4, 0, 4.6, 12, 4.6, 0.92, 100, 0, 0, 1, 0, 1, "3.6% grasa"],
["leche_sl", "Leche entera sin lactosa", "Líquidos base", 3.6, 3.8, 4.6, 0, 12, 4.6, 4.6, 100, 0, 0, 1, 0, 1, "3.6% grasa"],
["prot_guisante", "Proteína de guisante", "Líquidos base", 5, 0, 0, 0, 95, 0, 0, 100, 0, 0, 1, 0, 1, "5% grasa"],
["leche_cabra", "Leche de cabra entera", "Líquidos base", 5.9, 7.9, 0, 3, 13.8, 3, 0.6, 100, 0, 0, 1, 0, 1, "5.9% grasa"],
["leche_oveja", "Leche de oveja entera", "Líquidos base", 6.5, 10.9, 0, 4.5, 17.4, 4.5, 0.9, 100, 0, 0, 1, 0, 1, "6.5% grasa"],
["leche_coco", "Leche de coco (17% grasa)", "Líquidos base", 17, 0, 2, 0, 21, 2, 2, 100, 0, 0, 1, 0, 1, "17% grasa"],
["clara", "Clara de huevo pasteurizada", "Nata, grasas y huevo", 0, 0, 0, 0, 12, 0, 0, 60, 0, 0, 0, 0, 2, "0% grasa"],
["huevo", "Huevo pasteurizado", "Nata, grasas y huevo", 11, 0, 0, 0, 23, 0, 0, 60, 0, 0, 0, 0, 2, "11% grasa"],
["creme_fraiche", "Crème fraîche 30%", "Nata, grasas y huevo", 30, 5, 0, 2.9, 35, 2.9, 0.58, 60, 0, 0, 0, 1, 2, "30% grasa"],
["yema", "Yema de huevo pasteurizada", "Nata, grasas y huevo", 30, 0, 0, 0, 47, 0, 0, 60, 0, 0, 0, 0, 2, "30% grasa"],
["nata35", "Nata 35%", "Nata, grasas y huevo", 35, 5, 0, 2.9, 40, 2.9, 0.58, 60, 0, 0, 0, 1, 2, "35% grasa"],
["nata_sl", "Nata sin lactosa 38%", "Nata, grasas y huevo", 38, 1.3, 2.7, 0, 42, 2.7, 2.7, 60, 0, 0, 0, 1, 2, "38% grasa"],
["mascarpone", "Mascarpone", "Nata, grasas y huevo", 42, 9.4, 0, 4.8, 51.4, 4.8, 1, 25, 0, 0, 0, 1, 2, "42% grasa"],
["mantequilla82", "Mantequilla 82%", "Nata, grasas y huevo", 82, 2, 0, 0.4, 84, 0.4, 0, 25, 0, 0, 0, 1, 2, "82% grasa"],
["mantequilla99", "Mantequilla clarificada 99%", "Nata, grasas y huevo", 99, 0, 0, 0, 99, 0, 0, 25, 0, 0, 0, 1, 2, "99% grasa"],
["aceite_girasol", "Aceite de girasol alto oleico", "Nata, grasas y huevo", 100, 0, 0, 0, 100, -140, 0, 25, 0, 0, 0, 1, 2, "100% grasa"],
["aceite_oliva", "Aceite de oliva virgen", "Nata, grasas y huevo", 100, 0, 0, 0, 100, -140, 0, 25, 0, 0, 0, 1, 2, "100% grasa"],
["grasa_coco", "Grasa / aceite de coco", "Nata, grasas y huevo", 100, 0, 0, 0, 100, -140, 0, 25, 0, 0, 0, 1, 2, "100% grasa"],
["leche_condensada", "Leche condensada", "Lácteos en polvo", 8, 18.7, 43.3, 12, 70, 55, 66, 15, 0, 0, 0, 1, 3, "18.7% sólidos lácteos"],
["lpe", "Leche en polvo entera", "Lácteos en polvo", 26, 69, 0, 41, 95, 41, 8, 15, 0, 0, 0, 1, 3, "69% sólidos lácteos"],
["prot_leche85", "Proteína de la leche 85 %", "Lácteos en polvo", 1.5, 93.5, 0, 4, 95, 4, 0.8, 15, 0, 0, 0, 1, 3, "93.5% sólidos lácteos"],
["lpd", "Leche en polvo desnatada", "Lácteos en polvo", 1, 94, 0, 54, 95, 54, 10.8, 15, 0, 0, 0, 1, 3, "94% sólidos lácteos"],
["caseinato", "Caseinato de calcio", "Lácteos en polvo", 0, 98, 0, 0.25, 98, 0, 0, 15, 0, 0, 0, 1, 3, "98% sólidos lácteos"],
["prot_serica", "Proteína sérica (WPC)", "Lácteos en polvo", 0, 98, 0, 0.3, 98, 0, 0, 15, 0, 0, 0, 1, 3, "98% sólidos lácteos"],
["maltodextrina", "Maltodextrina DE 12", "Azúcares", 0, 0, 99.5, 0, 99.5, 22, 21, 20, 0, 1, 0, 1, 4, "PAC 22 · POD 21"],
["glucosa_21", "Glucosa atomizada DE 21", "Azúcares", 0, 0, 99.5, 0, 99.5, 39, 23, 20, 0, 0, 0, 1, 4, "PAC 39 · POD 23"],
["glucosa_33", "Glucosa atomizada DE 33", "Azúcares", 0, 0, 99.5, 0, 99.5, 62, 24, 20, 0, 0, 0, 1, 4, "PAC 62 · POD 24"],
["glucosa_38", "Glucosa atomizada DE 38", "Azúcares", 0, 0, 99.5, 0, 99.5, 72, 26, 20, 0, 0, 0, 1, 4, "PAC 72 · POD 26"],
["caramelo_seco", "Caramelo en seco", "Azúcares", 0, 0, 95, 0, 97, 95, 88, 35, 0, 0, 0, 1, 4, "PAC 95 · POD 88"],
["lactosa", "Lactosa", "Azúcares", 0, 0, 0, 99.5, 99.5, 99.5, 20, 35, 0, 0, 0, 1, 4, "PAC 99.5 · POD 20"],
["azucar_moreno", "Azúcar moreno / panela", "Azúcares", 0, 0, 97, 0, 98, 100, 100, 35, 0, 0, 0, 1, 4, "PAC 100 · POD 100"],
["maltitol", "Maltitol", "Azúcares", 0, 0, 0, 0, 99.5, 100, 90, 35, 0, 0, 0, 1, 4, "PAC 100 · POD 90"],
["sacarosa", "Sacarosa (azúcar)", "Azúcares", 0, 0, 99.5, 0, 99.5, 100, 100, 35, 0, 0, 0, 1, 4, "PAC 100 · POD 100"],
["trehalosa", "Trehalosa", "Azúcares", 0, 0, 99.5, 0, 99.5, 100, 42, 35, 0, 0, 0, 1, 4, "PAC 100 · POD 42"],
["agave", "Sirope de agave", "Azúcares", 0, 0, 76, 0, 76, 175, 140, 35, 0, 0, 0, 1, 4, "PAC 175 · POD 140"],
["azucar_invertido", "Azúcar invertido", "Azúcares", 0, 0, 70, 0, 70, 190, 120, 35, 0, 0, 0, 1, 4, "PAC 190 · POD 120"],
["dextrosa", "Dextrosa", "Azúcares", 0, 0, 99.5, 0, 99.5, 190, 70, 35, 0, 0, 0, 1, 4, "PAC 190 · POD 70"],
["fructosa", "Fructosa", "Azúcares", 0, 0, 99.5, 0, 99.5, 190, 170, 35, 0, 0, 0, 1, 4, "PAC 190 · POD 170"],
["miel", "Miel", "Azúcares", 0, 0, 75, 0, 75, 190, 120, 35, 0, 0, 0, 1, 4, "PAC 190 · POD 120"],
["xilitol", "Xilitol", "Azúcares", 0, 0, 0, 0, 99.5, 225, 100, 35, 0, 0, 0, 1, 4, "PAC 225 · POD 100"],
["eritritol", "Eritritol", "Azúcares", 0, 0, 0, 0, 99.5, 280, 70, 35, 0, 0, 0, 1, 4, "PAC 280 · POD 70"],
["glicerina", "Glicerina (E422)", "Azúcares", 0, 0, 0, 0, 99.5, 370, 20, 35, 0, 0, 0, 1, 4, "PAC 370 · POD 20"],
["polidextrosa", "Polidextrosa", "Fibras y cuerpo", 0, 0, 0, 0, 90, 12, 5, 12, 0, 0, 0, 1, 5, "90% sólidos"],
["fibra_lino", "Fibra de lino", "Fibras y cuerpo", 8, 0, 0, 0, 93, 0, 0, 12, 0, 0, 0, 1, 5, "93% sólidos"],
["almidon", "Almidón de maíz", "Fibras y cuerpo", 0, 0, 0, 0, 95, 0, 0, 12, 0, 0, 0, 1, 5, "95% sólidos"],
["inulina88", "Inulina 88", "Fibras y cuerpo", 0, 0, 12, 0, 98, 12, 12, 12, 0, 0, 0, 1, 5, "98% sólidos"],
["inulina96", "Inulina 96 (fibra)", "Fibras y cuerpo", 0, 0, 4, 0, 98, 4, 4, 12, 0, 0, 0, 1, 5, "98% sólidos"],
["oligofructosa", "Oligofructosa", "Fibras y cuerpo", 0, 0, 28, 0, 98, 28, 28, 12, 0, 0, 0, 1, 5, "98% sólidos"],
["cremodan216", "Cremodan SE 216", "Estabilizantes", 60, 0, 0, 0, 98, 0, 0, 1.5, 1, 0, 0, 0, 6, "con emulsionante"],
["neutro_cremas", "Neutro cremas SE 30", "Estabilizantes", 68, 0, 0, 0, 98, 0, 0, 1.5, 1, 0, 0, 0, 6, "con emulsionante"],
["neutro_sorbetes", "Neutro sorbetes SL 29", "Estabilizantes", 2, 0, 24, 0, 98, 24, 24, 1.5, 1, 0, 0, 0, 6, "con emulsionante"],
["agar", "Agar agar", "Estabilizantes", 0, 0, 0, 0, 94, 0, 0, 1.5, 1, 0, 0, 0, 6, "solo espesante"],
["gelatina", "Gelatina en hojas", "Estabilizantes", 0, 0, 0, 0, 92, 0, 0, 1.5, 1, 0, 0, 0, 6, "solo espesante"],
["garrofin", "Goma garrofín (LBG)", "Estabilizantes", 0, 0, 0, 0, 95, 0, 0, 1.5, 1, 0, 0, 0, 6, "solo espesante"],
["guar", "Goma guar", "Estabilizantes", 0, 0, 0, 0, 95, 0, 0, 1.5, 1, 0, 0, 0, 6, "solo espesante"],
["naturemul", "Naturemul (emulsionante natural)", "Estabilizantes", 0, 0, 0, 0, 95, 0, 0, 1.5, 1, 0, 0, 0, 6, "solo espesante"],
["pectina_am", "Pectina amarilla", "Estabilizantes", 0, 0, 0, 0, 95, 0, 0, 1.5, 1, 0, 0, 0, 6, "solo espesante"],
["palta", "Aguacate (pulpa)", "Fruta", 26.4, 0, 0.66, 0, 34.6, 0.66, 0.66, 70, 0, 0, 0, 0, 7, "0.7% azúcar"],
["alcachofa", "Alcachofa pelada (pulpa)", "Fruta", 0.2, 0, 1, 0, 15, 1.2, 1, 70, 0, 0, 0, 0, 7, "1% azúcar"],
["limon_zumo", "Zumo de limón", "Fruta", 0, 0, 2, 0, 8, 2, 2, 70, 0, 0, 0, 0, 7, "2% azúcar"],
["tomate", "Tomate maduro (pulpa)", "Fruta", 0.2, 0, 2.6, 0, 5, 3.1, 2.6, 70, 0, 0, 0, 0, 7, "2.6% azúcar"],
["piel_limon", "Piel de limón", "Fruta", 0.2, 0, 3, 0, 50, 0, 0, 70, 0, 0, 0, 0, 7, "3% azúcar"],
["pure_yuzu", "Zumo de yuzu 100%", "Fruta", 0, 0, 3, 0, 10, 3, 3, 70, 0, 0, 0, 0, 7, "3% azúcar"],
["piquillo", "Pimiento del piquillo", "Fruta", 0.3, 0, 4, 0, 8, 4.8, 4, 70, 0, 0, 0, 0, 7, "4% azúcar"],
["frambuesa", "Frambuesa fresca", "Fruta", 0.6, 0, 5, 0, 13, 5, 5, 70, 0, 0, 0, 0, 7, "5% azúcar"],
["mora", "Mora", "Fruta", 0.5, 0, 5, 0, 12, 5, 5, 70, 0, 0, 0, 0, 7, "5% azúcar"],
["fresa", "Fresa fresca", "Fruta", 0.3, 0, 6, 0, 10, 6, 6, 70, 0, 0, 0, 0, 7, "6% azúcar"],
["pure_frambuesa", "Puré de frambuesa 100%", "Fruta", 0.8, 0, 6, 0, 15, 7, 7, 70, 0, 0, 0, 0, 7, "6% azúcar"],
["sandia", "Sandía (pulpa)", "Fruta", 0.2, 0, 6, 0, 8, 6, 6, 70, 0, 0, 0, 0, 7, "6% azúcar"],
["coco_pulpa", "Coco fresco (pulpa)", "Fruta", 34.7, 0, 6.23, 0, 53.1, 6.23, 6.23, 70, 0, 0, 0, 0, 7, "6.2% azúcar"],
["boniato", "Boniato cocido (pulpa)", "Fruta", 0.1, 0, 6.5, 0, 24, 7, 6.5, 70, 0, 0, 0, 0, 7, "6.5% azúcar"],
["pomelo", "Pomelo (pulpa)", "Fruta", 0, 0, 7.31, 0, 7.1, 7.31, 7.31, 70, 0, 0, 0, 0, 7, "7.3% azúcar"],
["melocoton", "Melocotón (pulpa)", "Fruta", 0.3, 0, 8, 0, 12, 8, 8, 70, 0, 0, 0, 0, 7, "8% azúcar"],
["melon", "Melón (pulpa)", "Fruta", 0.2, 0, 8, 0, 10, 8, 8, 70, 0, 0, 0, 0, 7, "8% azúcar"],
["kiwi", "Kiwi (pulpa)", "Fruta", 0.5, 0, 9, 0, 17, 9, 9, 70, 0, 0, 0, 0, 7, "9% azúcar"],
["naranja_zumo", "Zumo de naranja", "Fruta", 0.2, 0, 9, 0, 12, 9, 9, 70, 0, 0, 0, 0, 7, "9% azúcar"],
["damasco", "Albaricoque (pulpa)", "Fruta", 0.1, 0, 9.24, 0, 14.6, 9.24, 9.24, 70, 0, 0, 0, 0, 7, "9.2% azúcar"],
["kinoto", "Kumquat (entero)", "Fruta", 0.1, 0, 9.36, 0, 18.7, 9.36, 9.36, 70, 0, 0, 0, 0, 7, "9.4% azúcar"],
["ciruela", "Ciruela (pulpa)", "Fruta", 0.2, 0, 9.92, 0, 14.3, 9.92, 9.92, 70, 0, 0, 0, 0, 7, "9.9% azúcar"],
["arandano", "Arándano", "Fruta", 0.3, 0, 10, 0, 15, 10, 10, 70, 0, 0, 0, 0, 7, "10% azúcar"],
["manzana", "Manzana (pulpa)", "Fruta", 0.2, 0, 10, 0, 14, 10, 10, 70, 0, 0, 0, 0, 7, "10% azúcar"],
["pera", "Pera (pulpa)", "Fruta", 0.1, 0, 10, 0, 15, 10, 10, 70, 0, 0, 0, 0, 7, "10% azúcar"],
["pina", "Piña (pulpa)", "Fruta", 0.1, 0, 10, 0, 14, 10, 10, 70, 0, 0, 0, 0, 7, "10% azúcar"],
["zumo_mandarina", "Zumo de mandarina", "Fruta", 0, 0, 10.5, 0, 12, 10.7, 10.7, 70, 0, 0, 0, 0, 7, "10.5% azúcar"],
["maracuya", "Pulpa de maracuyá", "Fruta", 0.7, 0, 11, 0, 20, 11, 11, 70, 0, 0, 0, 0, 7, "11% azúcar"],
["kaki", "Kaki / caqui (pulpa)", "Fruta", 0.4, 0, 12.53, 0, 21.8, 12.53, 12.53, 70, 0, 0, 0, 0, 7, "12.5% azúcar"],
["cereza", "Cereza (pulpa)", "Fruta", 0.2, 0, 13, 0, 18, 13, 13, 70, 0, 0, 0, 0, 7, "13% azúcar"],
["mucilago", "Mucílago de cacao (no fermentado)", "Fruta", 0.2, 0, 13, 0, 15, 14, 13, 70, 0, 0, 0, 0, 7, "13% azúcar"],
["pure_coco", "Puré de coco 90%", "Fruta", 31.8, 0, 13.4, 0, 60, 13.4, 13.4, 70, 0, 0, 0, 0, 7, "13.4% azúcar"],
["granada", "Granada (pulpa)", "Fruta", 0.2, 0, 13.67, 0, 19, 13.67, 13.67, 70, 0, 0, 0, 0, 7, "13.7% azúcar"],
["mango", "Mango fresco (pulpa)", "Fruta", 0.4, 0, 14, 0, 18, 14, 14, 70, 0, 0, 0, 0, 7, "14% azúcar"],
["higo", "Higo (pulpa)", "Fruta", 0.3, 0, 16, 0, 21, 16, 16, 70, 0, 0, 0, 0, 7, "16% azúcar"],
["uva", "Uva (pulpa)", "Fruta", 0.2, 0, 16, 0, 19, 16, 16, 70, 0, 0, 0, 0, 7, "16% azúcar"],
["platano", "Plátano (pulpa)", "Fruta", 0.3, 0, 17, 0, 25, 17, 17, 70, 0, 0, 0, 0, 7, "17% azúcar"],
["pure_pasion", "Puré de fruta de la pasión 90%", "Fruta", 0.63, 0, 18.4, 0, 24.5, 18.4, 18.4, 70, 0, 0, 0, 0, 7, "18.4% azúcar"],
["pure_mandarina", "Puré de mandarina 90%", "Fruta", 0, 0, 18.7, 0, 20, 19, 19, 70, 0, 0, 0, 0, 7, "18.7% azúcar"],
["pure_mango", "Puré de mango 90%", "Fruta", 0.18, 0, 21.7, 0, 25, 21.7, 21.7, 70, 0, 0, 0, 0, 7, "21.7% azúcar"],
["ciruela_pasa", "Ciruela pasa", "Fruta", 0.1, 0, 38.13, 0, 67.1, 38.13, 38.13, 70, 0, 0, 0, 0, 7, "38.1% azúcar"],
["praline_almendra", "Praliné de almendra 50%", "Frutos secos y pastas", 30, 0, 50, 0, 100, 8.0, 50, 25, 0, 0, 0, 0, 8, "30% grasa"],
["praline_avellana", "Praliné de avellana 50%", "Frutos secos y pastas", 30, 0, 50, 0, 100, 8.0, 50, 25, 0, 0, 0, 0, 8, "30% grasa"],
["tahini", "Tahini (pasta de sésamo)", "Frutos secos y pastas", 55, 0, 1, 0, 97, -76.0, 1, 25, 0, 0, 0, 0, 8, "55% grasa"],
["pasta_almendra", "Pasta pura de almendra", "Frutos secos y pastas", 60, 0, 4, 0, 100, -80.0, 0, 25, 0, 0, 0, 0, 8, "60% grasa"],
["pasta_avellana", "Pasta pura de avellana", "Frutos secos y pastas", 60, 0, 4, 0, 100, -80.0, 4, 25, 0, 0, 0, 0, 8, "60% grasa"],
["pasta_cacahuete", "Pasta pura de cacahuete", "Frutos secos y pastas", 60, 0, 4, 0, 100, -80.0, 4, 25, 0, 0, 0, 0, 8, "60% grasa"],
["pasta_nuez", "Pasta de nuez / pecana", "Frutos secos y pastas", 62, 0, 3, 0, 100, -83.8, 3, 25, 0, 0, 0, 0, 8, "62% grasa"],
["pasta_pistacho", "Pasta pura de pistacho", "Frutos secos y pastas", 63, 0, 4, 0, 100, -84.2, 0, 25, 0, 0, 0, 0, 8, "63% grasa"],
["coco_rallado", "Coco rallado", "Frutos secos y pastas", 65, 0, 7, 0, 97, -84.0, 7, 25, 0, 0, 0, 0, 8, "65% grasa"],
["cacao22", "Cacao en polvo 22-24%", "Chocolate y cacao", 23, 0, 0, 0, 100, -159.3, 0, 30, 0, 0, 0, 0, 9, "0% azúcar · 23% grasa"],
["pasta_cacao", "Pasta pura de cacao 100%", "Chocolate y cacao", 55, 0, 0, 0, 100, -126, 0, 30, 0, 0, 0, 0, 9, "0% azúcar · 55% grasa"],
["manteca_cacao", "Manteca de cacao", "Chocolate y cacao", 100, 0, 0, 0, 100, -90, 0, 30, 0, 0, 0, 0, 9, "0% azúcar · 100% grasa"],
["guanaja", "Chocolate negro 70% (Guanaja)", "Chocolate y cacao", 42, 0, 29, 0, 100, -59.2, 29, 30, 0, 0, 0, 0, 9, "29% azúcar · 42% grasa"],
["jivara", "Chocolate con leche 40% (Jivara)", "Chocolate y cacao", 41, 0, 34, 9.3, 100, 0.9, 36, 30, 0, 0, 0, 0, 9, "34% azúcar · 41% grasa"],
["manjari", "Chocolate negro 64% (Manjari)", "Chocolate y cacao", 40, 0, 35, 0, 100, -44, 35, 30, 0, 0, 0, 0, 9, "35% azúcar · 40% grasa"],
["b2b_oveja", "Bean to bar de leche de oveja", "Chocolate y cacao", 41, 0, 36, 8, 100, 2, 38, 30, 0, 0, 0, 0, 9, "36% azúcar · 41% grasa"],
["ivoire", "Chocolate blanco 35% (Ivoire)", "Chocolate y cacao", 40, 0, 42.9, 8.4, 100, 19.9, 45.1, 30, 0, 0, 0, 0, 9, "42.9% azúcar · 40% grasa"],
["yogur_desc_arg", "Yogur descremado", "Lácteos con sabor", 0.2, 11.3, 0, 5.9, 11.5, 5.9, 1.18, 100, 0, 0, 0, 0, 10, "11.5% sólidos"],
["yogur_entero_arg", "Yogur entero natural", "Lácteos con sabor", 3, 10.9, 0, 5.3, 13.9, 5.3, 1.06, 100, 0, 0, 0, 0, 10, "13.9% sólidos"],
["kefir_oveja", "Kéfir de oveja", "Lácteos con sabor", 6, 11, 0, 4.5, 17, 4.5, 0.9, 100, 0, 0, 0, 0, 10, "17% sólidos"],
["arroz_leche", "Arroz con leche (elaborado)", "Lácteos con sabor", 2.5, 20.5, 2, 3.5, 25, 5, 2, 100, 0, 0, 0, 0, 10, "25% sólidos"],
["yogur_griego", "Yogur griego 10%", "Lácteos con sabor", 10, 15, 0, 5.9, 25, 5, 1, 100, 0, 0, 0, 0, 10, "25% sólidos"],
["ricota", "Ricota de leche entera", "Lácteos con sabor", 11.8, 17.3, 0, 4, 29.1, 4, 0.8, 100, 0, 0, 0, 0, 10, "29.1% sólidos"],
["petit_suisse", "Queso Petit Suisse", "Lácteos con sabor", 14, 17.9, 0, 0, 31.9, 0, 0, 100, 0, 0, 0, 0, 10, "31.9% sólidos"],
["queso_crema_arg", "Queso crema entero untable", "Lácteos con sabor", 22.6, 11.2, 0, 3.9, 33.8, 3.9, 0.78, 100, 0, 0, 0, 0, 10, "33.8% sólidos"],
["queso_crema", "Queso crema natural", "Lácteos con sabor", 24, 12, 0, 4.5, 36, 4.5, 1, 100, 0, 0, 0, 0, 10, "36% sólidos"],
["quescrem_yogur", "Queso crema yogur culinario", "Lácteos con sabor", 26, 14, 0, 5, 40, 5, 1, 100, 0, 0, 0, 0, 10, "40% sólidos"],
["mozzarella", "Queso Mozzarella", "Lácteos con sabor", 19.3, 30.0, 0, 3.3, 49.3, 3.3, 0.66, 100, 0, 0, 0, 0, 10, "49.3% sólidos"],
["queso_cremoso", "Queso cremoso", "Lácteos con sabor", 22.9, 27.2, 0, 4.2, 50.1, 4.2, 0.84, 30, 0, 0, 0, 0, 10, "50.1% sólidos"],
["queso_azul", "Queso azul", "Lácteos con sabor", 31.1, 28.7, 0, 4.3, 59.8, 4.3, 0.86, 30, 0, 0, 0, 0, 10, "59.8% sólidos"],
["parmesano", "Queso Parmesano", "Lácteos con sabor", 24.4, 41.3, 0, 0, 65.7, 0, 0, 30, 0, 0, 0, 0, 10, "65.7% sólidos"],
["gorgonzola", "Queso Gorgonzola", "Lácteos con sabor", 43.7, 24.6, 0, 0, 68.3, 0, 0, 30, 0, 0, 0, 0, 10, "68.3% sólidos"],
["dulce_leche", "Dulce de leche heladero", "Lácteos con sabor", 4, 16, 50, 6, 70, 70, 80, 30, 0, 0, 0, 0, 10, "70% sólidos"],
["ddl_light", "Dulce de leche light", "Lácteos con sabor", 1.6, 0, 47.23, 5.67, 71.5, 52.9, 48.36, 30, 0, 0, 0, 0, 10, "71.5% sólidos"],
["ddl_repostero", "Dulce de leche repostero", "Lácteos con sabor", 7.5, 0, 49.11, 5.89, 71.5, 55, 50.29, 30, 0, 0, 0, 0, 10, "71.5% sólidos"],
["ddl_clasico", "Dulce de leche clásico", "Lácteos con sabor", 9, 0, 50.71, 6.09, 75.7, 56.8, 51.93, 30, 0, 0, 0, 0, 10, "75.7% sólidos"],
["vinagre", "Vinagre", "Aromas y otros", 0, 0, 0, 0, 0, 0, 0, 15, 0, 0, 0, 0, 11, "0% sólidos"],
["cafe_espresso", "Café espresso", "Aromas y otros", 0, 0, 0, 0, 2, 0, 0, 15, 0, 0, 0, 0, 11, "2% sólidos"],
["enzima", "Coadyuvante enzimático (pectinasa, amilasa…)", "Aromas y otros", 0, 0, 0, 0, 2, 0, 0, 15, 0, 0, 0, 0, 11, "2% sólidos"],
["arroz_cocido", "Arroz cocido", "Aromas y otros", 0.3, 0, 0, 0, 30, 0, 0, 15, 0, 0, 0, 0, 11, "30% sólidos"],
["levadura_fresca", "Levadura fresca", "Aromas y otros", 0, 0, 0, 0, 30, 0, 0, 15, 1, 0, 0, 0, 11, "30% sólidos"],
["aroma_vainilla", "Extracto de vainilla", "Aromas y otros", 0, 0, 63, 0, 63, 63, 63, 15, 0, 0, 0, 0, 11, "63% sólidos"],
["croissant", "Croissant", "Aromas y otros", 21, 0, 8, 0, 80, 8, 8, 15, 0, 0, 0, 0, 11, "80% sólidos"],
["vainilla_vaina", "Vainilla en vaina", "Aromas y otros", 0, 0, 0, 0, 80, 0, 0, 15, 0, 0, 0, 0, 11, "80% sólidos"],
["harina", "Harina de trigo floja", "Aromas y otros", 1, 0, 0, 0, 86, 0, 0, 15, 0, 0, 0, 0, 11, "86% sólidos"],
["canela", "Canela en polvo", "Aromas y otros", 1.2, 0, 2.2, 0, 89, 2, 2, 15, 0, 0, 0, 0, 11, "89% sólidos"],
["avena_copos", "Copos de avena", "Aromas y otros", 7, 0, 1, 0, 91, 1, 1, 15, 0, 0, 0, 0, 11, "91% sólidos"],
["impulsor", "Impulsor / bicarbonato", "Aromas y otros", 0, 0, 0, 0, 98, 0, 0, 15, 1, 0, 0, 0, 11, "98% sólidos"],
["acido_ascorbico", "Ácido ascórbico (E300)", "Aromas y otros", 0, 0, 0, 0, 99, 0, 0, 15, 1, 0, 0, 0, 11, "99% sólidos"],
["sal", "Sal", "Aromas y otros", 0, 0, 0, 0, 99.5, 100, 0, 15, 0, 0, 0, 0, 11, "99.5% sólidos"],
["acido_citrico", "Ácido cítrico (E330)", "Aromas y otros", 0, 0, 0, 0, 100, 0, 0, 15, 0, 0, 0, 0, 11, "100% sólidos"],
["cafe_soluble", "Café soluble", "Aromas y otros", 0.2, 0, 3, 0, 100, 0, 0, 15, 0, 0, 0, 0, 11, "100% sólidos"],
["baileys", "Licor de crema (Baileys)", "Alcohol", 15, 0, 21, 3, 39, 175, 21, 10, 0, 0, 0, 0, 12, "PAC 175 · POD 21"],
["vino_px", "Vino dulce Pedro Ximénez", "Alcohol", 0, 0, 25, 0, 25, 178, 25, 10, 0, 0, 0, 0, 12, "PAC 178 · POD 25"],
["brandy", "Brandy 38%", "Alcohol", 0, 0, 0, 0, 0, 242, 0, 10, 0, 0, 0, 0, 12, "PAC 242 · POD 0"],
["ron", "Ron 38%", "Alcohol", 0, 0, 0, 0, 0, 242, 0, 10, 0, 0, 0, 0, 12, "PAC 242 · POD 0"],
["anis", "Anís seco 35%", "Alcohol", 0, 0, 0, 0, 0, 315, 0, 10, 0, 0, 0, 0, 12, "PAC 315 · POD 0"],
["whisky", "Whisky 40%", "Alcohol", 0, 0, 0, 0, 0, 360, 0, 10, 0, 0, 0, 0, 12, "PAC 360 · POD 0"],
["inc_avellana", "Avellana tostada en grano", "Inclusiones (después de mantecar)", 61, 0, 4, 0, 97, 4, 4, 25, 0, 0, 0, 0, 13, "4% azúcar"],
["inc_galleta", "Galleta troceada", "Inclusiones (después de mantecar)", 20, 0, 30, 0, 97, 30, 30, 25, 0, 0, 0, 0, 13, "30% azúcar"],
["inc_almendra", "Almendra caramelizada", "Inclusiones (después de mantecar)", 38, 0, 35, 0, 96, 35, 35, 25, 0, 0, 0, 0, 13, "35% azúcar"],
["inc_brownie", "Brownie en dados", "Inclusiones (después de mantecar)", 22, 0, 38, 0, 80, 38, 38, 25, 0, 0, 0, 0, 13, "38% azúcar"],
["var_pistacho", "Variegato de pistacho", "Inclusiones (después de mantecar)", 32, 0, 38, 0, 80, -20, 38, 25, 0, 0, 0, 0, 13, "38% azúcar"],
["inc_cookie", "Masa de galleta (cookie dough)", "Inclusiones (después de mantecar)", 18, 0, 40, 0, 85, 40, 40, 25, 0, 0, 0, 0, 13, "40% azúcar"],
["inc_crocanti", "Crocanti de avellana", "Inclusiones (después de mantecar)", 34, 0, 42, 0, 97, 42, 42, 25, 0, 0, 0, 0, 13, "42% azúcar"],
["inc_choco_chip", "Perlas de chocolate", "Inclusiones (después de mantecar)", 30, 0, 45, 0, 100, -20, 45, 25, 0, 0, 0, 0, 13, "45% azúcar"],
["var_chocolate", "Variegato de chocolate", "Inclusiones (después de mantecar)", 24, 0, 48, 0, 80, 20, 48, 25, 0, 0, 0, 0, 13, "48% azúcar"],
["var_frambuesa", "Variegato de frambuesa", "Inclusiones (después de mantecar)", 0.3, 0, 52, 0, 60, 54, 52, 25, 0, 0, 0, 0, 13, "52% azúcar"],
["caramelo_untuoso", "Caramelo untuoso", "Inclusiones (después de mantecar)", 12, 0, 55, 2, 78, 55, 52, 25, 0, 0, 0, 0, 13, "55% azúcar"],
["var_caramelo", "Variegato de caramelo salado", "Inclusiones (después de mantecar)", 6, 0, 55, 2, 72, 58, 60, 25, 0, 0, 0, 0, 13, "55% azúcar"],
["batata_dulce", "Dulce de boniato (batata)", "Inclusiones (después de mantecar)", 0.1, 0, 65, 0, 68.3, 65, 65, 25, 0, 0, 0, 0, 13, "65% azúcar"],
["inc_fruta_conf", "Fruta confitada", "Inclusiones (después de mantecar)", 0.2, 0, 70, 0, 78, 70, 70, 25, 0, 0, 0, 0, 13, "70% azúcar"],
["merm_ciruela", "Mermelada de ciruela", "Inclusiones (después de mantecar)", 0.2, 0, 73.1, 0, 78, 73.1, 73.1, 25, 0, 0, 0, 0, 13, "73.1% azúcar"],
["merm_frutilla", "Mermelada de fresa", "Inclusiones (después de mantecar)", 0.6, 0, 73.2, 0, 78, 73.2, 73.2, 25, 0, 0, 0, 0, 13, "73.2% azúcar"],
["merm_durazno", "Mermelada de melocotón", "Inclusiones (después de mantecar)", 0.1, 0, 76.4, 0, 80, 76.4, 76.4, 25, 0, 0, 0, 0, 13, "76.4% azúcar"],
["inc_merengue", "Merengue troceado", "Inclusiones (después de mantecar)", 0, 0, 93, 0, 97, 93, 93, 25, 0, 0, 0, 0, 13, "93% azúcar"]];
const F={}; FDB.forEach((r,i)=>F[r[0]]={n:r[1],cat:r[2],max:r[10],base:r[13],gr:r[15],et:r[16],i});
/* Los pasos NO usan una clasificacion mia: usan la de la pagina,
   cajaDeIng(I), que es la que ya estaba bien y la que usan las casillas
   del sistema viejo. Por eso la manteca de cacao cae en Grasas y no en
   Sabor. Orden pedido: sabor, liquido, neutro, azucares, solidos,
   grasas, otros. Se leen de arriba a abajo en cada columna. */
const SEC=[
 {n:1,col:0,t:'Sabor',    s:'lo que define el helado',   cajas:['sabor']},
 {n:2,col:0,t:'Líquido',  s:'cierra el kilo solo',       cajas:['water']},
 {n:3,col:0,t:'Neutro',   s:'vida útil y resistencia',   cajas:['neutro'], p:['est']},
 /* El PAC y el POD NO se repiten aqui: viven en CRITICOS, que es donde se
    setean, y tenerlos dos veces daba dos sitios distintos donde arrastrar
    lo mismo. Aqui queda el % de azucares, que en CRITICOS no esta. El
    boton de Correccion automatica sigue cumpliendo los tres objetivos
    -azucares, PAC y POD-: lee las metas, no estas barras. */
 {n:4,col:0,t:'Azúcares', s:'dulzor y dureza',           cajas:['sugars'], p:['az'], k:'sugars', slv:1},
 /* "Solidos totales" tampoco se repite: es la SUMA de msnf + azucares +
    grasa, asi que era una barra que no se puede mover sin contradecir a
    las otras tres, y encima pegada a una de ellas. La cifra sigue a la
    vista en COMPOSICION, arriba. */
 {n:5,col:1,t:'Sólidos',  s:'cuerpo: polvos y fibras',   cajas:['msnf','fibra'], p:['msnf','lacAgua'], k:'msnf'},
 {n:6,col:1,t:'Grasas',   s:'cremosidad',                cajas:['fat'],   p:['gr'], k:'fat'},
 {n:7,col:1,t:'Otros',    s:'lo que no entra arriba',    cajas:['otros']},
 /* Las inclusiones NO son un paso mio: van en cur.extras, fuera del
    balance, y las maneja el panel propio de la pagina, que se cuelga
    al final de la segunda columna. */
];
const CAJAS_TODAS=['sabor','water','neutro','sugars','msnf','fibra','fat','otros'];
const cajaDe=id=>{ const I=(typeof ing==='function')?ing(id):null;
 if(!I) return 'otros';
 const k=(typeof cajaDeIng==='function')?cajaDeIng(I):'otros';
 return CAJAS_TODAS.includes(k)?k:'otros'; };
const NOM={est:'Estabilizante',msnf:'Sólidos lácteos',lacAgua:'Lactosa en agua',az:'Azúcares',gr:'Grasa',
 pac:'PAC',pod:'POD',solids:'Sólidos totales'};
const SUB={lacAgua:'techo 11: arena que rasca',az:'incluye la lactosa',
 pac:'dureza · pts/kg',pod:'dulzor · pts/kg'};
/* la escala de cada medidor: [izquierda, derecha] */
const ESC={est:[0,1],msnf:[0,16],lacAgua:[0,20],az:[8,36],gr:[0,20],pac:[220,370],pod:[110,270],solids:[18,52]};
/* mi clave -> la perilla de la pagina. TODAS pasan por onKnob(), que es
   quien fija el objetivo, pone el candado, mueve la vitrina cuando se
   pide otro PAC y llama al balanceador. */
const KNOBK={gr:'fat',msnf:'msnf',az:'sugars',pac:'pac',pod:'pod',solids:'solids'};
const Q=s=>document.querySelector(s);
const hayCur=()=>typeof cur!=='undefined'&&cur&&Array.isArray(cur.items);
/* Un ingrediente que no este en mi tabla -uno que crees vos en la
   pestaña Ingredientes- NO puede quedar invisible: se le deducen el
   paso y la etiqueta de la propia pagina. */
function meta(id){
 const f=F[id], I=(typeof ing==='function')?ing(id):null;
 if(f) return f;
 if(!I) return {n:id,cat:'',max:100,base:0,et:'—',i:9999};
 const g=(I.mgl||0)+(I.mgc||0)+(I.mgo||0);
 const et=[g?g.toFixed(0)+'% grasa':'',(I.azu||0)?I.azu.toFixed(0)+'% azúcar':''].filter(Boolean).join(' · ')||'tuyo';
 return {n:I.n||id,cat:I.cat||'',max:100,base:0,et,i:9000};
}

function rangos(){
 const T=(typeof TYPES!=='undefined'&&hayCur()&&TYPES[cur.type])||{};
 const sp=T.stabPct||0.4;
 const rp=(typeof rangeFor==='function'&&hayCur())?rangeFor(cur.type,'pac',cur.temp):(T.pac||[281,300]);
 return {gr:T.fat||[6,12], msnf:T.msnf||[8,12], az:T.sugars||[18,24],
         est:[+(sp*0.8).toFixed(2),+(sp*1.25).toFixed(2)], lacAgua:[0,10.5],
         pac:rp, pod:T.pod||[150,200], solids:T.solids||[35,42]};
}
function valores(){
 if(!hayCur()) return {gr:0,msnf:0,az:0,est:0,lacAgua:0,pac:0,pod:0};
 const c=compute(cur.items);
 return {gr:c.fat,msnf:c.msnf,az:c.sugars,est:c.stab,
         lacAgua:c.water>0?c.lactose/c.water*100:0, pac:c.pac, pod:c.pod, solids:c.solids};
}
const total=()=>hayCur()?(cur.items.reduce((a,x)=>a+x.g,0)||1000):1000;
/* el que cierra el kilo: el agua, o si no el liquido mas abundante */
const rellenoIt=()=>{ if(!hayCur()) return null;
 return cur.items.find(x=>x.id==='agua')
     || cur.items.filter(x=>cajaDe(x.id)==='water').sort((p,q)=>q.g-p.g)[0] || null; };
function cerrarKilo(mov){
 const r=rellenoIt(); if(!r||r===mov) return;
 const otros=cur.items.reduce((a,x)=>a+(x===r?0:x.g),0);
 r.g=Math.max(0,Math.round((1000-otros)*10)/10);
}
const sumaCaja=k=>!k?0:cur.items.reduce((a,it)=>{const I=ing(it.id);
  return a+((I&&typeof cajaDeIng==='function'&&cajaDeIng(I)===k)?it.g:0);},0);

function medidor(k,tit){
 const kn=KNOBK[k], e=ESC[k]||[0,1];
 const t=NOM[k]===tit?'':`${NOM[k]}${SUB[k]?`<i>${SUB[k]}</i>`:''}`;
 return `<div class="fpar${kn?' tira':''}" data-k="${k}">
   <div class="top"><span class="lb">${t}${kn?'<i class="tiralab">arrastrá para pedirla</i>':''}</span>
   <span class="vl">–</span></div>
   <div class="ftrack"><span class="fzone"></span><span class="fmark"></span>
     ${kn?`<input type="range" class="fdrag" min="${e[0]}" max="${e[1]}" step="${k==='pac'||k==='pod'?1:0.1}" value="${e[0]}" data-knob="${kn}">`:''}
   </div></div>`;
}
/* QUÉ SABORES SON DE CADA FAMILIA.
   Elegir chocolate y que la casilla Sabor ofreciera alcachofa, tomate y
   zumo de limón antes que el cacao era absurdo: el catálogo se filtraba
   sólo por casilla y la familia no pintaba nada. Esto es sólo para la
   casilla Sabor: en Líquido, Azúcares, Neutro o Grasas la familia no
   cambia qué ingredientes valen -una nata es una nata-. Las categorías
   son las de la ficha de cada ingrediente (I.cat). */
const CAT_FAM={
 crema:      ['Lácteos','Huevo','Otros','Azúcares','Alcohol'],
 chocolate:  ['Chocolate y cacao','Otros'],
 frutosecos: ['Frutos secos','Otros'],
 yogur:      ['Lácteos','Otros'],
 sorbete:    ['Fruta','Otros','Alcohol'],
 citrico:    ['Fruta','Otros'],
 vegano:     ['Fruta','Frutos secos','Chocolate y cacao','Otros'],
 paleta:     ['Fruta','Otros'],
};
/* Devuelve los <optgroup> ya hechos, no sólo los <option>: el que llama
   los envolvía en un grupo propio y los optgroup no se anidan. */
function catalogo(caja,ya){
 const lista=(typeof ings==='function')?ings():[];
 /* ALFABETICO. Antes ordenaba por meta().i, que es el orden en que estan
    escritos en la tabla: util para quien la escribio, inservible para
    buscar "nata" en una lista de 88. localeCompare con 'es' para que la
    N y la Ñ y los acentos caigan donde tienen que caer. */
 const op=lista.filter(I=>!ya.has(I.id)&&cajaDe(I.id)===caja)
   .sort((x,y)=>x.n.localeCompare(y.n,'es',{sensitivity:'base',numeric:true}));
 if(!op.length) return '';
 const linea=I=>`<option value="${esc(I.id)}">${esc(I.n)} · ${esc(meta(I.id).et)}</option>`;
 const grupo=(lab,xs)=>xs.length?`<optgroup label="${lab}">${xs.map(linea).join('')}</optgroup>`:'';
 const fam=(caja==='sabor'&&hayCur())?CAT_FAM[cur.type]:null;
 if(!fam) return grupo(ROT[caja]||'Otros',op);
 const dentro=op.filter(I=>fam.includes(I.cat)), fuera=op.filter(I=>!fam.includes(I.cat));
 /* No se esconde nada: una vainilla en un chocolate es legítima. Los de
    la familia van arriba y el resto queda debajo, a un scroll. */
 if(!dentro.length||!fuera.length) return grupo(ROT[caja]||'Otros',op);
 const nom=((typeof TYPES!=='undefined'&&TYPES[cur.type]&&TYPES[cur.type].n)||'esta familia').toLowerCase();
 return grupo('Para '+nom,dentro)+grupo('El resto',fuera);
}
const ROT={sabor:'Sabor',water:'Líquidos',neutro:'Estabilizantes',sugars:'Azúcares',
 msnf:'Sólidos lácteos',fibra:'Fibras',fat:'Grasas',otros:'Otros'};
const firma=()=>hayCur()?cur.items.map(x=>x.id+(x.fixed?'*':'')).join('|'):'';
let ultimaFirma=null;

/* El panel de inclusiones va al pie de la SEGUNDA columna, justo antes
   de la linea del total. Ojo: .ftot ya no es hijo directo de #facil
   -esta dentro de la columna-, asi que insertBefore contra #facil
   reventaba con NotFoundError. */
function colgarInclusiones(ex){
 if(!ex) return;
 const box=Q('#facil'); if(!box) return;
 const col=box.children[1]||box.children[0]; if(!col) return;
 const tot=col.querySelector('.ftot');
 if(ex.parentElement===col && (!tot||ex.nextElementSibling===tot)) return;
 if(tot) col.insertBefore(ex,tot); else col.appendChild(ex);
}
function construir(){
 const box=Q('#facil'); if(!box||!hayCur()) return;
 /* el panel de inclusiones vive DENTRO de la grilla: lo desengancho
    antes de rehacer el HTML y lo vuelvo a colgar, si no se destruye */
 const exG=box.querySelector('[data-p=extras]'); if(exG) exG.remove();
 const ya=new Set(cur.items.map(x=>x.id)), rel=rellenoIt();
 const COL=[[],[]];
 SEC.forEach(s=>COL[s.col].push(((s)=>{
  const prop=!!s.k, sum=prop?sumaCaja(s.k):0;
  const filas=cur.items.map((it,i)=>({it,i})).filter(o=>s.cajas.includes(cajaDe(o.it.id)))
    /* ALFABETICO dentro de cada casilla, como en los desplegables: asi se
       encuentra cada ingrediente sin buscarlo. Solo cambia el orden en que
       se ven; cada fila sigue apuntando a su ingrediente por data-i. */
    .sort((a,b)=>String(meta(a.it.id).n).localeCompare(String(meta(b.it.id).n),'es',{sensitivity:'base',numeric:true}));
  const rows=filas.map(({it,i})=>{
    const v=meta(it.id), au=it===rel;
    const tope0=Math.max(10,Math.round(typeof topeDeIngrediente==='function'?topeDeIngrediente(i):1000));
    /* El neutro se usa a 3-5 g por kilo: con una barra de 0 a 967 g, un
       milimetro de raton eran 4 g y era imposible afinarlo. Su barra va
       de 0 a 15 g (o al doble de lo que ya lleva, si es mas). */
    const tope=cajaDe(it.id)==='neutro'?Math.min(tope0,Math.max(15,Math.ceil(it.g*2))):tope0;
    const paso=it.g<20?0.5:1;
    const cuo=prop&&sum>0?`<span class="cuo">${(it.g/sum*100).toFixed(0)}%</span>`:(prop?'<span class="cuo">–</span>':'');
    return `<div class="frw${au?' auto':''}" data-i="${i}">
      <div class="nm">${v.n}<small>${au?'cierra el kilo · ':''}${v.et}</small></div>
      <input type="range" min="0" max="${tope}" step="${paso}" value="${it.g}"${au?' disabled':''}>
      ${cuo}
      <span><input class="gin" type="number" min="0" step="0.5" value="${+it.g.toFixed(1)}"${au?' disabled':''}><b class="pct">0%</b></span>
      <button class="pin${it.fixed?' on':''}" title="Clavar: el balance no lo toca">📌</button>
      <button class="fdel" title="quitar">×</button></div>`;}).join('');
  const op=s.cajas.map(c=>catalogo(c,ya)).join('');   // catalogo ya trae sus optgroup
  const slv=s.slv&&filas.length?`<button class="slv" data-action="resolver-az">∑ Sólo los azúcares<em>reparte azúcares, PAC y POD sin tocar nada más</em></button>`:'';
  return `<section class="fsec${s.p&&s.p.length>1?' dual':''}${s.p&&s.p.length>2?' tri':''}${prop?' prop':''}${filas.length||s.p?'':' vacia'}">
    <div class="fcab"><div class="ft"><em>${s.n}</em>${s.t}<i>${s.s}</i></div>
      ${s.p?`<div class="fpars">${s.p.map(k=>medidor(k,s.t)).join('')}</div>`:''}</div>
    <div class="frows">${rows}</div>
    <select><option value="">+ agregar…</option>${op}</select>${slv}</section>`;
 })(s)));
 COL[1].push(`<div class="ftot"><span>Mezcla <b id="ftotg">0 g</b></span>
   <span>Lote <b>${(typeof ui!=='undefined'?ui.batchKg:1)} kg</b></span></div>`);
 /* EL BOTON DE FORMULAR, ARRIBA DEL TODO.
    La idea de la casa: usted dice que helado quiere, el programa marca
    los limites, usted se coloca donde quiera dentro de ellos, mete los
    ingredientes con los que de verdad trabaja -que en una heladeria son
    los que hay, no los del catalogo entero- y pulsa aqui. */
 box.innerHTML=COL.map(c=>`<div class="fcol">${c.join('')}</div>`).join('');
  colgarInclusiones(exG);
 ultimaFirma=firma();
 pintar();
}

function pintar(){
 const box=Q('#facil'); if(!box||!hayCur()) return;
 if(firma()!==ultimaFirma){construir();return;}
 const m=total(), R=rangos(), V=valores();
 box.querySelectorAll('.frw').forEach(rw=>{
   const it=cur.items[+rw.dataset.i]; if(!it)return;
   const sec=rw.closest('.fsec'), k=sec.classList.contains('prop')?null:null;
   rw.querySelector('.pct').textContent=(it.g/m*100).toFixed(1)+'%';
   const sl=rw.querySelector('input[type=range]'), gi=rw.querySelector('.gin');
   if(!tocando(sl)&&+sl.value!==+it.g.toFixed(1)) sl.value=it.g;
   if(!tocando(gi)&&document.activeElement!==gi) gi.value=+it.g.toFixed(1);
   const p=rw.querySelector('.pin'); p.classList.toggle('on',!!it.fixed);
 });
 box.querySelectorAll('.fsec.prop').forEach(sec=>{
   const cuos=sec.querySelectorAll('.cuo'); if(!cuos.length)return;
   const idx=[...sec.querySelectorAll('.frw')].map(r=>+r.dataset.i);
   const sum=idx.reduce((a,i)=>a+(cur.items[i]?cur.items[i].g:0),0);
   idx.forEach((i,j)=>{if(cuos[j])cuos[j].textContent=sum>0?(cur.items[i].g/sum*100).toFixed(0)+'%':'–';});
 });
 box.querySelectorAll('.fpar').forEach(el=>{
   const k=el.dataset.k, r=R[k]||[0,1], v=V[k]||0, off=v<r[0]||v>r[1], e=ESC[k]||[0,1];
   const pc=x=>Math.min(100,Math.max(0,(x-e[0])/(e[1]-e[0])*100));
   const vl=el.querySelector('.vl');
   vl.textContent=(k==='pac'||k==='pod')?Math.round(v):((k==='est'?v.toFixed(2):v.toFixed(1))+'%');
   vl.className='vl'+(off?' off':'');
   const z=el.querySelector('.fzone'), mk=el.querySelector('.fmark'), dr=el.querySelector('.fdrag');
   z.style.left=pc(r[0])+'%'; z.style.width=(pc(r[1])-pc(r[0]))+'%';
   mk.style.left='calc('+pc(v)+'% - 1.5px)';
   mk.className='fmark'+(off?' off':'');
   if(dr&&!tocando(dr)) dr.value=v;
 });
 const tg=Q('#ftotg'); if(tg){tg.textContent=Math.round(m)+' g';tg.className=Math.abs(m-1000)>1?'off':'';}
}

/* --- fluidez ---------------------------------------------------------
   refreshAll() completo cuesta ~16 ms (5,9 el dibujo del aspecto y 5
   redibujando la lista vieja que esta OCULTA). A 60 eventos por segundo
   de arrastre eso satura el hilo y la pagina se siente pegada.
   Mientras se arrastra se repinta SOLO lo barato -medidores de criticos
   (PAC/POD), aros y mis numeros, ~2,5 ms- coalescido a un repintado por
   fotograma; al soltar se hace el refreshAll completo.
   OJO: pintarCriterios hay que llamarlo a mano, porque la pagina se lo
   salta cuando ui.drag esta puesto y cuando src no es una perilla suya.
   -------------------------------------------------------------------- */
let arrastre=false, raf=0, pendiente=null;
/* la pagina ya tiene arrastrando(el): "mientras el dedo esta sobre un
   deslizador, nadie le reescribe el valor". Hay que USARLA, porque mirar
   document.activeElement no alcanza: en un arrastre el foco se mueve y
   el repintado le mete el valor nuevo, y el pulgar salta hacia atras.
   Mi bandera se llamaba igual y la tapaba. */
function tocando(el){
 try{ if(typeof arrastrando==='function'&&arrastrando(el)) return true; }catch(e){}
 return document.activeElement===el;
}
function enMarco(fn){ pendiente=fn;
 if(!raf) raf=requestAnimationFrame(()=>{raf=0;const f=pendiente;pendiente=null;if(f)f();}); }
function ligero(){
 try{
   const c=compute(cur.items);
   if(typeof refreshGauges==='function') refreshGauges(c);
   if(typeof refreshRings==='function')  refreshRings(c);
   if(typeof refreshEscala==='function') refreshEscala(c);
   if(typeof pintarCriterios==='function') pintarCriterios();
 }catch(e){ console.error('formulador facil (ligero):',e); }
 pintar();
}
function completo(){ refreshAll('ing'); }
function repintar(){ arrastre ? enMarco(ligero) : completo(); }
function finArrastre(){
 if(!arrastre) return;
 arrastre=false; if(typeof ui!=='undefined') ui.drag=false;
 refreshAll('ing');
}
addEventListener('pointerup',finArrastre,true);
addEventListener('pointercancel',finArrastre,true);

/* --- eventos --- */
function tocar(it,g,mov){
 /* El kilo se cierra con el liquido (leche, agua o bebida vegetal): si
    subis un ingrediente, el liquido baja lo mismo y la mezcla sigue en
    1000 g. Antes eso pasaba en silencio y parecia que no se movia nada;
    ahora la fila del liquido se ilumina y dice cuanto bajo o subio. */
 const r=rellenoIt(), g0=r?r.g:0;
 it.g=Math.max(0,+g||0); cerrarKilo(mov?it:null); repintar();
 if(r&&r!==it){ const d=Math.round((r.g-g0)*10)/10; if(d) avisarKilo(r,d); }
}
let kiloAcum=0, kiloT=0, kiloId=null;
function avisarKilo(r,d){
 if(kiloId!==r.id){kiloAcum=0;kiloId=r.id;}
 kiloAcum=Math.round((kiloAcum+d)*10)/10;
 const pon=()=>{const i=cur.items.indexOf(r);
   const rw=Q('#facil .frw[data-i="'+i+'"]'); if(!rw) return;
   const tx=(kiloAcum>0?'+':'−')+Math.abs(kiloAcum).toLocaleString('es')+' g para cerrar el kilo';
   rw.setAttribute('data-kilo',tx); rw.classList.remove('kilo-mueve'); void rw.offsetWidth; rw.classList.add('kilo-mueve');};
 pon(); setTimeout(pon,30);
 clearTimeout(kiloT);
 kiloT=setTimeout(()=>{kiloAcum=0;kiloId=null;
   document.querySelectorAll('#facil .frw[data-kilo]').forEach(x=>{x.removeAttribute('data-kilo');x.classList.remove('kilo-mueve');});},4000);
}
document.addEventListener('pointerdown',e=>{
 const t=e.target;
 if(t.closest&&t.closest('#facil')&&t.type==='range'&&!t.disabled){
   arrastre=true; if(typeof ui!=='undefined') ui.drag=true;
 }
},true);
document.addEventListener('input',e=>{
 const t=e.target; if(!t.closest||!t.closest('#facil'))return;
 if(t.classList.contains('fdrag')){      // perilla: PEDIR una cifra
   const k=t.dataset.knob;
   if(typeof onKnob==='function') onKnob(k,+t.value);
   else if(typeof moverEnProporcion==='function'){ moverEnProporcion(k,+t.value); cerrarKilo(null); repintar(); }
   return;
 }
 const rw=t.closest('.frw'); if(!rw)return;
 const it=cur.items[+rw.dataset.i]; if(!it)return;
 if(t.type==='range'||t.classList.contains('gin')) tocar(it,t.value,true);
},true);
document.addEventListener('change',e=>{
 const s=e.target.closest&&e.target.closest('#facil');
 if(!s||e.target.tagName!=='SELECT'||!e.target.value)return;
 const id=e.target.value; e.target.value='';
 if(typeof anadirIngrediente==='function') anadirIngrediente(id);
 else {cur.items.push({id,g:0,fixed:false}); refreshAll('ing');}
 construir();
});
document.addEventListener('click',e=>{
 const t=e.target; if(!t.closest||!t.closest('#facil'))return;
 const rw=t.closest('.frw'); if(!rw)return;
 const i=+rw.dataset.i, it=cur.items[i]; if(!it)return;
 if(t.classList.contains('pin')){ it.fixed=!it.fixed; refreshAll('ing'); construir(); return; }
 if(t.classList.contains('fdel')){ cur.items.splice(i,1); cerrarKilo(null); refreshAll('ing'); construir(); }
});

/* --- los graficos, a la izquierda --- */
function mudarGraficos(){
 const c=Q('.col-c'); if(!c) return;
 /* los aros de composicion se QUEDAN arriba de los ingredientes: es su
    sitio natural, se mira el aro mientras se mueve la perilla */
 const pie=Q('.col-b .pie'); if(pie) c.appendChild(pie);
 /* las inclusiones van a la derecha -son lo que se toca- pero fuera del
    balance: cierran la lista como paso 8 */
 const ex=Q('[data-p=extras]');
 colgarInclusiones(ex);
 if(ex){const h=ex.querySelector('h3');
   if(h&&!h.querySelector('.f7n')) h.insertAdjacentHTML('afterbegin','<em class="f7n">8</em>');}
}
/* una sola vez: el pie arranca plegado y las inclusiones abiertas */
if(typeof S!=='undefined'&&S&&S.settings){
 S.settings.panels=S.settings.panels||{};
 if(!S.settings.f2pliegue){
   S.settings.panels.legal=true; S.settings.panels.costo=true; S.settings.panels.extras=false;
   S.settings.f2pliegue=1; if(typeof save==='function') save();
 }
}

/* --- engancharse al recalculo de la pagina --- */
/* OJO: "hay que reconstruir?" se decide por si hay PASOS (.fsec), no por
   si el contenedor tiene hijos: el panel de inclusiones que mudamos aqui
   dentro ya cuenta como hijo, y con esa comprobacion el formulador se
   quedaba vacio al volver de otra pestaña. Y primero se construye,
   despues se mudan los paneles. */
function refrescarFacil(){
 const b=Q('#facil'); if(!b) return;
 if(b.querySelector('.fsec')) pintar(); else construir();
 mudarGraficos();
}
const _ra=window.refreshAll;
window.refreshAll=function(){
 /* durante un arrastre NO se hace el repintado completo de 16 ms, venga
    de donde venga la llamada (incluida la de onKnob): solo lo barato,
    un repintado por fotograma. Al soltar se hace el completo. */
 if(arrastre){ enMarco(ligero); return; }
 const r=_ra.apply(this,arguments);
 try{ refrescarFacil(); }catch(err){ console.error('formulador facil:',err); }
 return r;
};
setInterval(()=>{ if(Q('#facil')&&hayCur()) refrescarFacil(); },500);
})();
