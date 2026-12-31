/** "1 day", "2 days". */
export const countDays = (n: number) => `${n.toLocaleString()} day${n === 1 ? '' : 's'}`

/** Puts "a" or "an" in front, by first letter. */
export const withArticle = (word: string) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`
