/* Hand written replacement for the config.h which configure or CMake would generate for
 * libxml2 2.15.4 and libxslt 1.1.45 on Linux (glibc), macOS and Windows (MinGW). */
#ifndef DEFINE_EDITOR_CONFIG_H
#define DEFINE_EDITOR_CONFIG_H

#define HAVE_STDINT_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_SNPRINTF 1
#define HAVE_VSNPRINTF 1
#define HAVE_STAT 1
#define HAVE_LOCALE_H 1
#define XML_THREAD_LOCAL _Thread_local
#define XML_SYSCONFDIR "/etc"
#define HAVE_DECL_GLOB 0
#define HAVE_DECL_MMAP 0
#define PACKAGE "libxslt"
#define VERSION "1.1.45"

#ifdef _WIN32
#define HAVE__STAT 1
#define HAVE_SYS_TIMEB_H 1
#define HAVE_FTIME 1
#define HAVE_DECL_GETENTROPY 0
#else
#define HAVE_DECL_GETENTROPY 1
#define HAVE_PTHREAD_H 1
#define HAVE_UNISTD_H 1
#define HAVE_SYS_TIME_H 1
#define HAVE_GETTIMEOFDAY 1
#define HAVE_CLOCK_GETTIME 1
#define HAVE_GMTIME_R 1
#define HAVE_LOCALTIME_R 1
#define HAVE_STRXFRM_L 1
#ifdef __APPLE__
#define HAVE_XLOCALE_H 1
#endif
#endif

#endif
