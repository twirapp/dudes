export interface PalettePreset {
  id: string
  name: string
  colors: string[]
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'twir',
    name: 'Twir Default',
    colors: [
      '#FFFFFF',
      '#D6D6D6',
      '#969696',
      '#5A5A5A',
      '#222222',
      '#000000',
      '#201533',
      '#E6AC0C',
      '#FF0000',
      '#3EC7D9',
      '#63C74D',
      '#FEAE34',
      '#B55088',
      '#68386C',
      '#2CE8F5',
      '#E43B44'
    ]
  },
  {
    id: 'grayscale',
    name: 'Body Grayscale',
    colors: [
      '#FFFFFF',
      '#EAEAEA',
      '#D5D5D5',
      '#BFBFBF',
      '#A8A8A8',
      '#929292',
      '#7B7B7B',
      '#646464',
      '#4D4D4D',
      '#363636',
      '#1F1F1F',
      '#000000'
    ]
  },
  {
    id: 'pico8',
    name: 'PICO-8',
    colors: [
      '#000000',
      '#1D2B53',
      '#7E2553',
      '#008751',
      '#AB5236',
      '#5F574F',
      '#C2C3C7',
      '#FFF1E8',
      '#FF004D',
      '#FFA300',
      '#FFEC27',
      '#00E436',
      '#29ADFF',
      '#83769C',
      '#FF77A8',
      '#FFCCAA'
    ]
  },
  {
    id: 'endesga32',
    name: 'Endesga 32',
    colors: [
      '#BE4A2F',
      '#D77643',
      '#EAD4AA',
      '#E4A672',
      '#B86F50',
      '#733E39',
      '#3E2731',
      '#A22633',
      '#E43B44',
      '#F77622',
      '#FEAE34',
      '#FEE761',
      '#63C74D',
      '#3E8948',
      '#265C42',
      '#193C3E',
      '#124E89',
      '#0099DB',
      '#2CE8F5',
      '#FFFFFF',
      '#C0CBDC',
      '#8B9BB4',
      '#5A6988',
      '#3A4466',
      '#262B44',
      '#181425',
      '#FF0044',
      '#68386C',
      '#B55088',
      '#F6757A',
      '#E8B796',
      '#C28569'
    ]
  }
]
