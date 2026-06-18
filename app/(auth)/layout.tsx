export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-tan flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img
            src="/logo.png"
            alt="Project Gold Running"
            className="h-20 w-auto mx-auto mix-blend-multiply"
          />
        </div>
        {children}
      </div>
    </div>
  )
}
