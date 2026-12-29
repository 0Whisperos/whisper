package handler

import (
	"net/http"

	"github.com/0Whisperos/whisper/im-server/internal/middleware"
	"github.com/0Whisperos/whisper/im-server/internal/model/request"
	"github.com/0Whisperos/whisper/im-server/internal/model/response"
	"github.com/0Whisperos/whisper/im-server/internal/service/profile"
	"github.com/gin-gonic/gin"
)

func AuthorizeAvatarUpload(context *gin.Context) {
	userID, ok := middleware.UserID(context)
	if !ok {
		writeProfileUnauthorized(context)
		return
	}
	var payload request.AvatarUploadAuthorization
	if err := context.ShouldBindJSON(&payload); err != nil {
		writeError(context, profile.ErrInvalidAvatar, profileErrorMappings...)
		return
	}
	authorization, err := profile.AuthorizeAvatarUpload(context.Request.Context(), userID, payload.ContentType)
	if writeError(context, err, profileErrorMappings...) {
		return
	}
	context.JSON(http.StatusOK, response.AvatarUploadAuthorization{
		ObjectKey: authorization.ObjectKey,
		UploadURL: authorization.URL,
		Method:    authorization.Method,
		Headers:   authorization.Headers,
		ExpiresAt: authorization.ExpiresAt,
	})
}

func AuthorizeAvatarDownload(context *gin.Context) {
	userID, ok := middleware.UserID(context)
	if !ok {
		writeProfileUnauthorized(context)
		return
	}
	authorization, err := profile.AuthorizeAvatarDownload(context.Request.Context(), userID)
	if writeError(context, err, profileErrorMappings...) {
		return
	}
	context.JSON(http.StatusOK, avatarDownloadResponse(authorization))
}

func avatarDownloadResponse(authorization profile.DownloadAuthorization) response.AvatarDownloadAuthorization {
	return response.AvatarDownloadAuthorization{
		ObjectKey:   authorization.ObjectKey,
		DownloadURL: authorization.URL,
		ExpiresAt:   authorization.ExpiresAt,
	}
}

var authorizeAvatarDownloads = profile.AuthorizeAvatarDownloads

func AuthorizeAvatarDownloads(c *gin.Context) {
	userID, ok := middleware.UserID(c)
	if !ok {
		writeProfileUnauthorized(c)
		return
	}
	var payload request.AvatarDownloads
	// Even the maximum 50 keys of 255 escaped Unicode characters fit this bound.
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 192<<10)
	if err := c.ShouldBindJSON(&payload); err != nil {
		writeError(c, profile.ErrInvalidAvatarBatch, profileErrorMappings...)
		return
	}
	targets := make([]profile.AvatarTarget, 0, len(payload.Avatars))
	for _, avatar := range payload.Avatars {
		targets = append(targets, profile.AvatarTarget{UserID: avatar.UserID, ObjectKey: avatar.AvatarObjectKey})
	}
	downloads, err := authorizeAvatarDownloads(c.Request.Context(), userID, targets)
	if writeError(c, err, profileErrorMappings...) {
		return
	}
	avatars := make([]response.UserAvatarDownload, 0, len(downloads))
	for _, download := range downloads {
		avatars = append(avatars, response.UserAvatarDownload{UserID: download.UserID, AvatarDownloadAuthorization: avatarDownloadResponse(download.DownloadAuthorization)})
	}
	c.Header("Cache-Control", "private, no-store")
	c.JSON(http.StatusOK, gin.H{"avatars": avatars})
}

func UpdateProfile(context *gin.Context) {
	userID, ok := middleware.UserID(context)
	if !ok {
		writeProfileUnauthorized(context)
		return
	}
	var payload request.UpdateProfile
	if err := context.ShouldBindJSON(&payload); err != nil {
		writeError(context, profile.ErrInvalidProfile, profileErrorMappings...)
		return
	}
	user, err := profile.UpdateProfile(
		context.Request.Context(),
		userID,
		payload.Nickname,
		payload.Signature,
		payload.AvatarObjectKey.Present,
		payload.AvatarObjectKey.Value,
	)
	if writeError(context, err, profileErrorMappings...) {
		return
	}
	context.JSON(http.StatusOK, profileResponse(user))
}

func writeProfileUnauthorized(context *gin.Context) {
	context.JSON(http.StatusUnauthorized, response.Error{ErrorCode: "invalid_token", Message: "invalid access token"})
}

var profileErrorMappings = []errorMapping{
	{Err: profile.ErrInvalidAvatarBatch, StatusCode: http.StatusBadRequest, ErrorCode: "invalid_request", Message: "invalid avatar download request"},
	{Err: profile.ErrInvalidProfile, StatusCode: http.StatusBadRequest, ErrorCode: "invalid_profile", Message: "nickname or signature is invalid"},
	{Err: profile.ErrInvalidAvatar, StatusCode: http.StatusBadRequest, ErrorCode: "invalid_avatar", Message: "avatar content type must be image/png"},
	{Err: profile.ErrAvatarTooLarge, StatusCode: http.StatusBadRequest, ErrorCode: "avatar_too_large", Message: "avatar must not exceed 5 MiB"},
	{Err: profile.ErrUnsupportedAvatar, StatusCode: http.StatusBadRequest, ErrorCode: "unsupported_avatar", Message: "avatar content is not a supported image"},
	{Err: profile.ErrAvatarKeyForbidden, StatusCode: http.StatusForbidden, ErrorCode: "avatar_key_forbidden", Message: "avatar does not belong to the current user"},
	{Err: profile.ErrAvatarNotFound, StatusCode: http.StatusNotFound, ErrorCode: "avatar_not_found", Message: "avatar not found"},
	{Err: profile.ErrUserNotFound, StatusCode: http.StatusNotFound, ErrorCode: "user_not_found", Message: "user not found"},
}
