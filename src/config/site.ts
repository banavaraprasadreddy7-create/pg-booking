export const brand = "StudentPG"

export const socialLinks = [
  { name: "Instagram", href: process.env.NEXT_PUBLIC_INSTAGRAM_URL },
  { name: "X", href: process.env.NEXT_PUBLIC_X_URL },
  { name: "LinkedIn", href: process.env.NEXT_PUBLIC_LINKEDIN_URL },
  { name: "Facebook", href: process.env.NEXT_PUBLIC_FACEBOOK_URL },
].filter((link): link is { name: string; href: string } => !!link.href?.startsWith("https://"))
