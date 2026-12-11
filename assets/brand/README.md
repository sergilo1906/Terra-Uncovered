# Recursos de marca de Terra Uncovered 2.0

Tots els recursos d'aquesta carpeta són creacions vectorials originals del projecte Terra Uncovered (sense imatges ni tipografies externes amb llicència restringida):

- `terra-emblem.svg`: Emblema principal «Horitzó i Rosa dels Vents» (1024×1024), combinant l'anell meridià, l'arc d'horitzó oceànic (`#78939B`), l'agulla nord en terracota (`#963F32`) i l'or antic (`#B89A61`) sobre carbó (`#211C17`).
- `terra-emblem-mono.svg`: Variant monocroma adaptativa per a capes del sistema, icones petites i segells.
- `terra-wordmark-dark.svg` i `terra-wordmark-light.svg`: Signatura editorial completa per a fons fosc i fons marfil.

En temps d'execució a React Native, `src/components/v2/BrandEmblem.tsx` dibuixa el mateix símbol mitjançant primitives geomètriques natives sense afegir dependències natives (`react-native-svg`).

Els PNG són exportacions per a React Native. `functional-icons.svg` conté els nous pictogrames originals d'interacció. Les deu unitats de mostra dels pictogrames i l'emblema no alteren els recursos natius de l'aplicació.
