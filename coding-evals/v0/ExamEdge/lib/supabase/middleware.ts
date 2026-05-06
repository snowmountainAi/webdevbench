import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  // Public routes that don't require authentication
  const publicRoutes = ['/login', '/auth/callback', '/auth/error']
  const isPublicRoute = publicRoutes.some(route => pathname.startsWith(route))

  // If user is not logged in and trying to access protected route
  if (!user && !isPublicRoute && pathname !== '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // If user is logged in, get their role and redirect to appropriate dashboard
  if (user && (pathname === '/' || pathname === '/login')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile) {
      const url = request.nextUrl.clone()
      switch (profile.role) {
        case 'admin':
          url.pathname = '/admin'
          break
        case 'teacher':
          url.pathname = '/teacher'
          break
        case 'student':
          url.pathname = '/student'
          break
        case 'parent':
          url.pathname = '/parent'
          break
        default:
          url.pathname = '/login'
      }
      return NextResponse.redirect(url)
    }
  }

  // Protect role-specific routes
  if (user && !isPublicRoute) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile) {
      const role = profile.role
      const isAdminRoute = pathname.startsWith('/admin')
      const isTeacherRoute = pathname.startsWith('/teacher')
      const isStudentRoute = pathname.startsWith('/student')
      const isParentRoute = pathname.startsWith('/parent')

      // Check if user is accessing a route they don't have permission for
      if (
        (isAdminRoute && role !== 'admin') ||
        (isTeacherRoute && role !== 'teacher') ||
        (isStudentRoute && role !== 'student') ||
        (isParentRoute && role !== 'parent')
      ) {
        const url = request.nextUrl.clone()
        url.pathname = `/${role}`
        return NextResponse.redirect(url)
      }
    }
  }

  return supabaseResponse
}
